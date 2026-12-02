// A nation's flag, stylized and flat (owner 12-02: "for world cup country logos just make it their stylized country
// flag"): the real flag's design, its stripes, crosses, stars and discs in flat shapes, and any coat of arms or emblem
// cut down to one or two plain shapes (never the official arms in detail). Drawn on a 150 x 100 box (3:2); the
// badge (lib/teamBadge.js) sets it in its frame. Keyed by FIFA code, the same codes as public/logos/nations and
// lib/flagEmoji.js: every nation Career and the World Cup pools use. A code with no flag here falls back to its two
// colours (flagSvg's second argument).
const f1 = n => (Math.round(n * 100) / 100).toString()
const rect = (x, y, w, h, f) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${f}"/>`
const poly = (pts, f) => `<path d="M${pts.map(p => p.map(f1).join(' ')).join('L')}Z" fill="${f}"/>`
const path = (d, f, extra = '') => `<path d="${d}" fill="${f}"${extra ? ' ' + extra : ''}/>`
const disc = (cx, cy, r, f) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${f}"/>`
const ring = (cx, cy, r, c, w) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="none" stroke="${c}" stroke-width="${f1(w)}"/>`
const bg = f => rect(0, 0, 150, 100, f)
// equal (or weighted: [colour, weight]) horizontal and vertical stripes
const parts = list => { const L = list.map(c => (Array.isArray(c) ? c : [c, 1])), t = L.reduce((s, [, w]) => s + w, 0); return { L, t } }
const H = (...list) => { const { L, t } = parts(list); let y = 0, o = ''; for (const [c, w] of L) { o += rect(0, y, 150, (w / t) * 100 + 0.3, c); y += (w / t) * 100 } return o }
const V = (...list) => { const { L, t } = parts(list); let x = 0, o = ''; for (const [c, w] of L) { o += rect(x, 0, (w / t) * 150 + 0.3, 100, c); x += (w / t) * 150 } return o }
const stripes = (n, a, b) => { let o = ''; for (let i = 0; i < n; i++) o += rect(0, (i * 100) / n, 150, 100 / n + 0.3, i % 2 ? b : a); return o }
// a star: n points, k the inner radius as a share of the outer
function star(cx, cy, r, f, n = 5, k = 0.382, rot = 0) {
  const pts = []
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + rot + (i * Math.PI) / n, rr = i % 2 ? r * k : r
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)])
  }
  return poly(pts, f)
}
// a crescent: the disc, bitten by a disc of the ground's colour
const cres = (cx, cy, r, f, ground, dx, r2 = r * 0.8, dy = 0) => disc(cx, cy, r, f) + disc(cx + dx, cy + dy, r2, ground)
// a sun: a disc with straight rays
const sun = (cx, cy, r, f, n = 12, k = 0.62, core = 0) => star(cx, cy, r, f, n, k) + (core ? disc(cx, cy, r * core, f) : '')
// a triangle from the hoist, its tip at x
const hoistTri = (x, f, y0 = 0, y1 = 100) => poly([[0, y0], [x, (y0 + y1) / 2], [0, y1]], f)
// crosses
const cross = (c, w, cx = 75, cy = 50) => rect(cx - w / 2, 0, w, 100, c) + rect(0, cy - w / 2, 150, w, c)
const nordic = (ground, c, inner = null) => bg(ground) + (inner ? cross(c, 22, 54) + cross(inner, 11, 54) : cross(c, 16, 54))
const saltire = (c, w) => `<path d="M0 0L150 100M150 0L0 100" stroke="${c}" stroke-width="${w}"/>`
// diagonal band, lower hoist to upper fly
const diagBand = (c, w) => `<path d="M0 100L150 0" stroke="${c}" stroke-width="${w}"/>`
// the Union Flag in a box (an ensign's canton)
const uj = (x = 0, y = 0, w = 75, h = 50) => `<g transform="translate(${x} ${y}) scale(${f1(w / 60)} ${f1(h / 30)})"><rect width="60" height="30" fill="#012169"/>` +
  `<path d="M0 0L60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0L60 30M60 0L0 30" stroke="#C8102E" stroke-width="2"/>` +
  `<path d="M30 0V30M0 15H60" stroke="#fff" stroke-width="10"/><path d="M30 0V30M0 15H60" stroke="#C8102E" stroke-width="6"/></g>`
const ensign = (ground, fly = '') => bg(ground) + uj() + fly
// a small plain shield (an emblem cut down): its fill, and a rim
const shield = (cx, cy, s, f, rim = null, inner = '') => `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(s / 20)})"><path d="M-9 -11H9V1C9 7 4 10 0 12C-4 10 -9 7 -9 1Z" fill="${f}"${rim ? ` stroke="${rim}" stroke-width="2"` : ''}/>${inner}</g>`
// a double-headed eagle, its wings spread (Albania, Serbia, Montenegro), centred, s its span
const eagle2 = (cx, cy, s, f) => `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(s / 100)})"><path d="M0 -26L-6 -34L-12 -32L-9 -26L-14 -22L-30 -30L-46 -24L-38 -18L-48 -10L-36 -8L-44 2L-30 2L-34 12L-20 8L-16 20L-10 16L-12 30L-4 24L0 34L4 24L12 30L10 16L16 20L20 8L34 12L30 2L44 2L36 -8L48 -10L38 -18L46 -24L30 -30L14 -22L9 -26L12 -32L6 -34Z" fill="${f}"/></g>`
// a single eagle, wings up (a plain emblem's stand-in: Egypt, Zambia, the Virgin Islands)
const eagle = (cx, cy, s, f) => `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(s / 100)})"><path d="M0 -30L-5 -22L-8 -10L-30 -34L-46 -30L-34 -20L-44 -14L-28 -6L-36 2L-18 2L-10 10L-14 30L0 22L14 30L10 10L18 2L36 2L28 -6L44 -14L34 -20L46 -30L30 -34L8 -10L5 -22Z" fill="${f}"/></g>`
const MAPLE = 'M75 22L80 32L86 29L83 46L93 36L95 42L104 40L100 50L106 53L90 63L93 69L78 66L78 80L72 80L72 66L57 69L60 63L44 53L50 50L46 40L55 42L57 36L67 46L64 29L70 32Z'

// colours used by many
const W = '#FFFFFF', K = '#000000', RED = '#CE1126', GRN = '#007A3D', GOLD = '#FCD116', BLU = '#0038A8'

export const FLAGS = {
  AFG: () => V(K, '#D32011', '#007A36') + ring(75, 50, 17, W, 3) + rect(70, 44, 10, 12, W),
  AIA: () => ensign('#012169', shield(112, 50, 30, W, null, disc(0, -4, 2.4, '#F18A00') + disc(-4, 2, 2.4, '#F18A00') + disc(4, 2, 2.4, '#F18A00') + rect(-8, 6, 16, 4, '#5AB8E8'))),
  ALB: () => bg('#E41E20') + eagle2(75, 50, 78, K),
  ALG: () => V('#006233', W) + cres(75, 50, 22, '#D21034', W, 6, 18) + star(88, 50, 9, '#D21034', 5, 0.382, Math.PI / 2),
  AND: () => V(['#10069F', 8], ['#FEDF00', 9], ['#D50032', 8]) + shield(75, 52, 26, '#C7A54A', '#8C6E1E', rect(-7, -9, 6, 8, '#FEDF00') + rect(1, -9, 6, 8, '#D50032')),
  ANG: () => H('#CC092F', K) + `<path d="M58 62A20 20 0 1 1 92 62" fill="none" stroke="#FFCB00" stroke-width="5"/>` + `<path d="M64 36L94 66" stroke="#FFCB00" stroke-width="4"/>` + star(66, 48, 7, '#FFCB00'),
  ARG: () => H('#74ACDF', W, '#74ACDF') + sun(75, 50, 14, '#F6B40E', 16, 0.6) + disc(75, 50, 6.5, '#F6B40E') + ring(75, 50, 6.5, '#85340A', 0.8),
  ARM: () => H('#D90012', '#0033A0', '#F2A800'),
  ARU: () => bg('#418FDE') + rect(0, 66, 150, 6, '#FBE122') + rect(0, 78, 150, 6, '#FBE122') + star(26, 26, 16, W, 4, 0.3) + star(26, 26, 13, '#EF3340', 4, 0.3),
  ASA: () => bg('#002B7F') + poly([[150, 0], [0, 50], [150, 100]], '#C8102E') + poly([[150, 9], [22, 50], [150, 91]], W) + eagle(108, 50, 34, '#B48A30'),
  ATG: () => bg('#CE1126') + poly([[0, 0], [150, 0], [120, 40], [30, 40]], K) + sun(75, 40, 22, '#FCD116', 16, 0.55) + poly([[30, 40], [120, 40], [105, 60], [45, 60]], '#0072C6') + poly([[45, 60], [105, 60], [75, 100]], W),
  AUS: () => ensign('#012169', star(37.5, 75, 12, W, 7, 0.45) + star(112, 82, 7, W, 7, 0.45) + star(112, 20, 6.5, W, 7, 0.45) + star(93, 44, 6.5, W, 7, 0.45) + star(131, 38, 6.5, W, 7, 0.45) + star(121, 56, 3.6, W)),
  AUT: () => H('#ED2939', W, '#ED2939'),
  AZE: () => H('#00B5E2', '#EF3340', '#509E2F') + cres(71, 50, 11, W, '#EF3340', 3, 9) + star(84, 50, 6, W, 8, 0.5),
  BAH: () => H('#00778B', '#FFC72C', '#00778B') + hoistTri(64, K),
  BAN: () => bg('#006A4E') + disc(67, 50, 30, '#F42A41'),
  BDI: () => poly([[0, 0], [150, 0], [75, 50]], '#CE1126') + poly([[0, 100], [150, 100], [75, 50]], '#CE1126') + poly([[0, 0], [75, 50], [0, 100]], '#1EB53A') + poly([[150, 0], [75, 50], [150, 100]], '#1EB53A') + saltire(W, 14) + disc(75, 50, 25, W) + star(75, 38, 6, '#CE1126', 6, 0.55) + star(65, 56, 6, '#CE1126', 6, 0.55) + star(85, 56, 6, '#CE1126', 6, 0.55),
  BEL: () => V(K, '#FDDA24', '#EF3340'),
  BEN: () => rect(0, 0, 150, 50, '#FCD116') + rect(0, 50, 150, 50, '#E8112D') + rect(0, 0, 60, 100, '#008751'),
  BER: () => ensign('#C8102E', shield(112, 52, 34, W, null, rect(-9, 1, 18, 11, '#C8102E') + disc(0, -3, 3, '#C8102E'))),
  BFA: () => H('#EF2B2D', '#009E49') + star(75, 50, 14, '#FCD116'),
  BHR: () => bg('#CE1126') + poly([[0, 0], [38, 0], [56, 10], [38, 20], [56, 30], [38, 40], [56, 50], [38, 60], [56, 70], [38, 80], [56, 90], [38, 100], [0, 100]], W),
  BHU: () => poly([[0, 0], [150, 0], [0, 100]], '#FFD520') + poly([[150, 0], [150, 100], [0, 100]], '#FF4E12') + `<path d="M30 74C48 56 58 70 74 52S100 38 120 26" fill="none" stroke="${W}" stroke-width="13" stroke-linecap="round"/>`,
  BIH: () => bg('#002395') + poly([[40, 0], [110, 0], [110, 100]], '#FECB00') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => star(28 + i * 10, 6 + i * 13, 5.5, W)).join(''),
  BLR: () => rect(0, 0, 150, 67, '#C8313E') + rect(0, 67, 150, 33, '#4AA657') + rect(0, 0, 18, 100, W) + [0, 1, 2, 3, 4].map(i => poly([[9, 6 + i * 20], [15, 14 + i * 20], [9, 22 + i * 20], [3, 14 + i * 20]], '#C8313E')).join(''),
  BLZ: () => bg('#003F87') + rect(0, 0, 150, 10, '#CE1126') + rect(0, 90, 150, 10, '#CE1126') + disc(75, 50, 28, W) + ring(75, 50, 25, '#3A7728', 3.5) + shield(75, 50, 22, '#5A3F23'),
  BOL: () => H('#D52B1E', '#F9E300', '#007934'),
  BOT: () => bg('#6DA9D2') + rect(0, 38, 150, 24, W) + rect(0, 42, 150, 16, K),
  BRA: () => bg('#009C3B') + poly([[75, 10], [138, 50], [75, 90], [12, 50]], '#FEDF00') + disc(75, 50, 22, '#002776') + `<path d="M53.5 45C66 41 84 42 96.5 52" fill="none" stroke="${W}" stroke-width="3.4"/>` + [[66, 57], [74, 62], [82, 58], [70, 66], [84, 64], [78, 54]].map(([x, y]) => disc(x, y, 1.1, W)).join(''),
  BRB: () => V('#00267F', '#FFC726', '#00267F') + path('M75 26L79 36H77V54L84 44L88 46L80 62H77V74H73V62H70L62 46L66 44L73 54V36H71Z', K),
  BRU: () => bg('#F7E017') + `<path d="M0 26L150 70" stroke="${W}" stroke-width="16"/><path d="M0 44L150 88" stroke="${K}" stroke-width="14"/>` + `<path d="M58 56A17 17 0 0 0 92 56" fill="none" stroke="#CF1126" stroke-width="5"/>` + rect(73, 34, 4, 26, '#CF1126') + poly([[64, 36], [86, 36], [75, 30]], '#CF1126'),
  BUL: () => H(W, '#00966E', '#D62612'),
  CAM: () => H('#032EA1', ['#E00025', 2], '#032EA1') + path('M48 66V60H54V50H58V42H62V50H70V36L75 28L80 36V50H88V42H92V50H96V60H102V66Z', W),
  CAN: () => V('#D52B1E', [W, 2], '#D52B1E') + path(MAPLE, '#D52B1E'),
  CAY: () => ensign('#012169', disc(112, 50, 20, W) + shield(112, 50, 26, '#C8102E', null, rect(-9, 1, 18, 11, '#00387B'))),
  CGO: () => poly([[0, 0], [110, 0], [0, 100]], '#009543') + poly([[150, 0], [150, 100], [40, 100]], '#DC241F') + poly([[110, 0], [150, 0], [40, 100], [0, 100]], '#FBDE4A'),
  CHA: () => V('#002664', '#FECB00', '#C60C30'),
  CHI: () => rect(0, 0, 150, 50, W) + rect(0, 50, 150, 50, '#D52B1E') + rect(0, 0, 50, 50, '#0039A6') + star(25, 25, 11, W),
  CHN: () => bg('#EE1C25') + star(25, 25, 15, '#FFFF00') + star(50, 10, 5, '#FFFF00', 5, 0.382, 0.4) + star(60, 20, 5, '#FFFF00', 5, 0.382, 0.9) + star(60, 35, 5, '#FFFF00', 5, 0.382, 0) + star(50, 45, 5, '#FFFF00', 5, 0.382, 0.4),
  CIV: () => V('#F77F00', W, '#009E60'),
  CMR: () => V('#007A5E', '#CE1126', '#FCD116') + star(75, 50, 12, '#FCD116'),
  COD: () => bg('#007FFF') + `<path d="M0 92L150 8" stroke="#F7D618" stroke-width="30"/><path d="M0 92L150 8" stroke="#CE1021" stroke-width="20"/>` + star(26, 22, 14, '#F7D618'),
  COK: () => ensign('#012169', Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * Math.PI * 2; return star(112 + 22 * Math.cos(a), 52 + 22 * Math.sin(a), 3.4, W) }).join('')),
  COL: () => H(['#FCD116', 2], '#003893', '#CE1126'),
  COM: () => H('#FFC61E', W, '#CE1126', '#3A75C4') + hoistTri(62, '#3D8E33') + cres(24, 50, 15, W, '#3D8E33', 6, 13) + [-12, -4, 4, 12].map(d => star(33, 50 + d * 1.3, 2.6, W)).join(''),
  CPV: () => bg('#003893') + rect(0, 50, 150, 25, W) + rect(0, 58.3, 150, 8.4, '#CF2027') + Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return star(56 + 22 * Math.cos(a), 62.5 + 22 * Math.sin(a), 3.6, '#F7D116') }).join(''),
  CRC: () => H('#002B7F', W, ['#CE1126', 2], W, '#002B7F') + disc(42, 50, 8, W) + disc(42, 50, 5.6, '#2C7B3F'),
  CRO: () => H('#FF0000', W, '#171796') + `<g transform="translate(75 50)"><path d="M-14 -18H14V6C14 16 6 20 0 22C-6 20 -14 16 -14 6Z" fill="${W}" stroke="#FF0000" stroke-width="1.4"/>` +
    [0, 1, 2, 3, 4].flatMap(r => [0, 1, 2, 3, 4].map(c => ((r + c) % 2 ? '' : rect(-14 + c * 5.6, -18 + r * 7, 5.6, 7, '#FF0000')))).join('') + '</g>',
  CTA: () => H('#003082', W, '#289728', '#FFCE00') + rect(63, 0, 24, 100, '#D21034') + star(20, 12.5, 9, '#FFCE00'),
  CUB: () => stripes(5, '#002A8F', W) + hoistTri(86, '#CF142B') + star(28, 50, 11, W),
  CUW: () => bg('#002B7F') + rect(0, 62, 150, 12, '#F9E814') + star(20, 20, 8, W) + star(36, 34, 10, W),
  CYP: () => bg(W) + path('M42 46C54 34 80 36 98 30C108 26 116 28 112 34C104 44 88 42 76 48C64 54 50 58 42 46Z', '#D57800') + `<path d="M58 70C66 76 72 76 75 74M92 70C84 76 78 76 75 74" fill="none" stroke="#4E5B31" stroke-width="3"/>`,
  CZE: () => rect(0, 0, 150, 50, W) + rect(0, 50, 150, 50, '#D7141A') + hoistTri(75, '#11457E'),
  DEN: () => nordic('#C8102E', W),
  DJI: () => rect(0, 0, 150, 50, '#6AB2E7') + rect(0, 50, 150, 50, '#12AD2B') + hoistTri(86, W) + star(28, 50, 10, '#D7141A'),
  DMA: () => bg('#006B3F') + cross('#FCD116', 14) + rect(68, 0, 4.7, 100, K) + rect(0, 43, 150, 4.7, K) + rect(77.3, 0, 4.7, 100, W) + rect(0, 52.3, 150, 4.7, W) + disc(75, 50, 18, '#D41C30') + disc(75, 50, 8, '#6B3D87') + Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return star(75 + 14 * Math.cos(a), 50 + 14 * Math.sin(a), 2.6, '#00A24F') }).join(''),
  DOM: () => rect(0, 0, 75, 50, '#002D62') + rect(75, 0, 75, 50, '#CE1126') + rect(0, 50, 75, 50, '#CE1126') + rect(75, 50, 75, 50, '#002D62') + cross(W, 16) + shield(75, 50, 16, '#00843D', null, rect(-6, -8, 12, 12, '#002D62')),
  ECU: () => H(['#FFDD00', 2], '#034EA2', '#ED1C24') + shield(75, 50, 30, '#8AB2D9', '#B8860B', poly([[-6, 4], [0, -6], [6, 4]], '#6B8E23')),
  EGY: () => H('#CE1126', W, K) + eagle(75, 50, 28, '#C09300'),
  ENG: () => bg(W) + cross('#CE1124', 20),
  EQG: () => H('#3E9A00', W, '#E32118') + hoistTri(40, '#0073CE') + shield(75, 50, 18, '#D0D0D0', null, poly([[-1.5, -8], [1.5, -8], [1.5, 8], [-1.5, 8]], '#3E9A00')),
  ERI: () => poly([[0, 0], [150, 0], [150, 50]], '#12AD2B') + poly([[0, 100], [150, 100], [150, 50]], '#4189DD') + poly([[0, 0], [150, 50], [0, 100]], '#EA0437') + ring(38, 50, 18, '#FFC726', 3.4) + rect(36.5, 34, 3, 32, '#FFC726'),
  ESP: () => H('#AA151B', ['#F1BF00', 2], '#AA151B') + `<g transform="translate(46 50)"><path d="M-10 -12H10V2C10 9 5 13 0 14C-5 13 -10 9 -10 2Z" fill="#AA151B" stroke="#C8A137" stroke-width="1.6"/><rect x="-10" y="-12" width="10" height="11" fill="#AA151B"/><rect x="0" y="-12" width="10" height="11" fill="#E8E8E8"/><path d="M-10 -1H10V2C10 9 5 13 0 14C-5 13 -10 9 -10 2Z" fill="#F1BF00"/><path d="M-6 -1V12M-2 -1V14M2 -1V14M6 -1V12" stroke="#AA151B" stroke-width="2"/><path d="M-10 -12H10V2C10 9 5 13 0 14C-5 13 -10 9 -10 2Z" fill="none" stroke="#C8A137" stroke-width="1.6"/>` +
    `<path d="M-15 -12V12M15 -12V12" stroke="#C8C8C8" stroke-width="3"/><path d="M-7 -14L-4 -18L0 -15L4 -18L7 -14Z" fill="#C8A137"/></g>`,
  EST: () => H('#0072CE', K, W),
  ETH: () => H('#078930', '#FCDD09', '#DA121A') + disc(75, 50, 20, '#0F47AF') + star(75, 51, 14, '#FCDD09'),
  FIJ: () => ensign('#68BFE5', shield(112, 54, 36, W, null, rect(-9, -11, 18, 5, '#CE1126') + `<path d="M0 -6V12M-9 3H9" stroke="#CE1126" stroke-width="2"/>`)),
  FIN: () => nordic(W, '#002F6C'),
  FRA: () => V('#002654', W, '#ED2939'),
  FRO: () => nordic(W, '#0065BD', '#EF303E'),
  GAB: () => H('#009E60', '#FCD116', '#3A75C4'),
  GAM: () => H(['#CE1126', 6], [W, 1], ['#0C1C8C', 4], [W, 1], ['#3A7728', 6]),
  GEO: () => bg(W) + cross('#FF0000', 16) + [[37.5, 25], [112.5, 25], [37.5, 75], [112.5, 75]].map(([x, y]) => cross2(x, y)).join(''),
  GER: () => H(K, '#DD0000', '#FFCE00'),
  GHA: () => H('#CE1126', '#FCD116', '#006B3F') + star(75, 50, 15, K),
  GIB: () => rect(0, 0, 150, 67, W) + rect(0, 67, 150, 33, '#DA000C') + path('M50 64V44H56V38H62V44H70V30H66V24H84V30H80V44H88V38H94V44H100V64Z', '#DA000C') + rect(72, 54, 6, 10, K),
  GNB: () => rect(0, 0, 150, 50, '#FCD116') + rect(0, 50, 150, 50, '#009E49') + rect(0, 0, 50, 100, '#CE1126') + star(25, 50, 12, K),
  GRE: () => stripes(9, '#0D5EAF', W) + rect(0, 0, 55.6, 55.6, '#0D5EAF') + rect(22.2, 0, 11.1, 55.6, W) + rect(0, 22.2, 55.6, 11.1, W),
  GRN: () => bg('#CE1126') + poly([[15, 15], [135, 15], [75, 50]], '#FCD116') + poly([[15, 85], [135, 85], [75, 50]], '#FCD116') + poly([[15, 15], [75, 50], [15, 85]], '#007A5E') + poly([[135, 15], [75, 50], [135, 85]], '#007A5E') + disc(75, 50, 10, '#CE1126') + star(75, 50, 7, '#FCD116') + [45, 75, 105].map(x => star(x, 7.5, 4.5, '#FCD116') + star(x, 92.5, 4.5, '#FCD116')).join('') + disc(32, 50, 5, '#E67E22'),
  GUA: () => V('#4997D0', W, '#4997D0') + `<path d="M62 58A15 15 0 0 0 88 58" fill="none" stroke="#3A7728" stroke-width="3.4"/>` + rect(68, 38, 14, 16, '#F6E7B0') + disc(75, 42, 3.4, '#3A7728'),
  GUI: () => V('#CE1126', '#FCD116', '#009460'),
  GUM: () => bg('#C62139') + rect(6, 6, 138, 88, '#00297B') + `<ellipse cx="75" cy="50" rx="17" ry="24" fill="#C62139"/><ellipse cx="75" cy="50" rx="14.5" ry="21.5" fill="#7BC8E8"/>` + rect(60.5, 56, 29, 15.5, '#E6C88C') + rect(73.5, 34, 3, 22, '#3A7728'),
  GUY: () => bg('#009E49') + poly([[0, 0], [150, 50], [0, 100]], W) + poly([[0, 4], [142, 50], [0, 96]], '#FCD116') + poly([[0, 0], [75, 50], [0, 100]], K) + poly([[0, 5], [68, 50], [0, 95]], '#CE1126'),
  HAI: () => H('#00209F', '#D21034') + rect(55, 33, 40, 34, W) + rect(62, 52, 26, 10, '#00843D') + rect(73.5, 36, 3, 18, '#5A3F23') + disc(75, 38, 4.5, '#00843D'),
  HKG: () => bg('#DE2910') + [0, 1, 2, 3, 4].map(i => `<ellipse cx="75" cy="36" rx="7" ry="14" fill="${W}" transform="rotate(${i * 72 + 15} 75 50)"/>`).join('') + disc(75, 50, 3, '#DE2910'),
  HON: () => H('#00BCE4', W, '#00BCE4') + star(75, 50, 4.5, '#00BCE4') + [[58, 42], [58, 58], [92, 42], [92, 58]].map(([x, y]) => star(x, y, 4.5, '#00BCE4')).join(''),
  HUN: () => H('#CD2A3E', W, '#436F4D'),
  IDN: () => H('#CE1126', W),
  IND: () => H('#FF9933', W, '#138808') + ring(75, 50, 11, '#000080', 2.2) + Array.from({ length: 12 }, (_, i) => `<path d="M75 50L${f1(75 + 10 * Math.cos(i * Math.PI / 6))} ${f1(50 + 10 * Math.sin(i * Math.PI / 6))}" stroke="#000080" stroke-width="1"/>`).join('') + disc(75, 50, 2, '#000080'),
  IRL: () => V('#169B62', W, '#FF883E'),
  IRN: () => H('#239F40', W, '#DA0000') + `<path d="M68 40C64 48 66 56 72 60M82 40C86 48 84 56 78 60M75 38V60" fill="none" stroke="#DA0000" stroke-width="3" stroke-linecap="round"/>`,
  IRQ: () => H('#CE1126', W, K) + `<path d="M50 56V46M56 56H66V48M72 56V44M78 56H90C94 56 96 52 94 48M100 56V46" fill="none" stroke="#007A3D" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  ISL: () => nordic('#02529C', W, '#DC1E35'),
  ISR: () => bg(W) + rect(0, 10, 150, 15, '#0038B8') + rect(0, 75, 150, 15, '#0038B8') + `<g fill="none" stroke="#0038B8" stroke-width="3.4" stroke-linejoin="miter"><path d="M75 33L89 57H61Z"/><path d="M75 67L61 43H89Z"/></g>`,
  ITA: () => V('#009246', W, '#CE2B37'),
  JAM: () => poly([[0, 0], [150, 0], [75, 50]], '#009B3A') + poly([[0, 100], [150, 100], [75, 50]], '#009B3A') + poly([[0, 0], [75, 50], [0, 100]], K) + poly([[150, 0], [75, 50], [150, 100]], K) + saltire('#FED100', 16),
  JOR: () => H(K, W, '#007A3D') + hoistTri(75, '#CE1126') + star(26, 50, 9, W, 7, 0.45),
  JPN: () => bg(W) + disc(75, 50, 30, '#BC002D'),
  KAZ: () => bg('#00AFCA') + sun(80, 40, 18, '#FEC50C', 24, 0.72) + disc(80, 40, 10, '#FEC50C') + path('M58 64C70 56 90 56 102 64C90 60 70 60 58 64Z', '#FEC50C') + rect(8, 0, 6, 100, '#FEC50C'),
  KEN: () => H(K, [W, 0.25], ['#BB0000', 1.2], [W, 0.25], '#006600') + `<ellipse cx="75" cy="50" rx="12" ry="30" fill="#BB0000"/><path d="M63 50C63 36 68 24 75 20C72 34 72 66 75 80C68 76 63 64 63 50ZM87 50C87 36 82 24 75 20C78 34 78 66 75 80C82 76 87 64 87 50Z" fill="${K}"/><ellipse cx="75" cy="50" rx="3" ry="8" fill="${W}"/>`,
  KGZ: () => bg('#E8112D') + sun(75, 50, 30, '#FFEF00', 40, 0.62) + disc(75, 50, 16, '#FFEF00') + disc(75, 50, 12.5, '#E8112D') + `<path d="M63 50H87M68 43C72 49 78 49 82 43M68 57C72 51 78 51 82 57" fill="none" stroke="#FFEF00" stroke-width="2"/>`,
  KOR: () => bg(W) + `<g transform="rotate(33.7 75 50)"><path d="M50 50A25 25 0 0 1 100 50Z" fill="#CD2E3A"/><path d="M50 50A25 25 0 0 0 100 50Z" fill="#0047A0"/><circle cx="62.5" cy="50" r="12.5" fill="#CD2E3A"/><circle cx="87.5" cy="50" r="12.5" fill="#0047A0"/></g>` +
    trigram(29, 19, 123.7, [1, 1, 1]) + trigram(121, 81, 123.7, [0, 0, 0]) + trigram(121, 19, 56.3, [1, 0, 1]) + trigram(29, 81, 56.3, [0, 1, 0]),
  KOS: () => bg('#244AA5') + path('M58 58C54 50 60 44 66 42C72 38 80 40 86 44C92 46 96 52 92 58C86 66 78 64 72 66C66 66 62 64 58 58Z', '#D0A650') + [0, 1, 2, 3, 4, 5].map(i => star(53 + i * 8.8, 30 - Math.sin((i / 5) * Math.PI) * 4, 3.4, W)).join(''),
  KSA: () => bg('#006C35') + `<path d="M40 40C46 30 50 46 56 36S66 44 72 32S82 46 90 36S102 42 110 34" fill="none" stroke="${W}" stroke-width="3.4" stroke-linecap="round"/>` + rect(40, 62, 66, 3.6, W) + poly([[106, 59], [116, 63.8], [106, 68.6]], W),
  KUW: () => H('#007A3D', W, '#CE1126') + poly([[0, 0], [38, 33.3], [38, 66.7], [0, 100]], K),
  LAO: () => H('#CE1126', ['#002868', 2], '#CE1126') + disc(75, 50, 20, W),
  LBN: () => H('#ED1C24', [W, 2], '#ED1C24') + path('M75 30L88 46H82L92 58H84L94 68H56L66 58H58L68 46H62Z', '#00A651'),
  LBR: () => stripes(11, '#BF0A30', W) + rect(0, 0, 45.5, 45.5, '#002868') + star(22.7, 22.7, 13, W),
  LBY: () => H('#E70013', [K, 2], '#239E46') + cres(71, 50, 12, W, K, 4, 10) + star(87, 50, 7, W),
  LCA: () => bg('#65CFFF') + poly([[75, 12], [112, 88], [38, 88]], W) + poly([[75, 18], [107, 88], [43, 88]], K) + poly([[75, 50], [112, 88], [38, 88]], '#FCD116'),
  LES: () => H('#00209F', [W, 1.5], '#009543') + path('M75 30L80 44C90 47 92 54 92 54H58C58 54 60 47 70 44Z', K),
  LIE: () => H('#002B7F', '#CE1126') + path('M24 32L22 18L30 24L36 14L42 24L50 18L48 32Z', '#FFD83D') + rect(24, 32, 24, 4, '#FFD83D'),
  LTU: () => H('#FDB913', '#006A44', '#C1272D'),
  LUX: () => H('#EA141D', W, '#51ADDA'),
  LVA: () => H(['#9E3039', 2], W, ['#9E3039', 2]),
  MAC: () => bg('#00785E') + path('M60 58C62 48 68 44 75 40C82 44 88 48 90 58C84 54 80 54 75 56C70 54 66 54 60 58Z', W) + `<path d="M58 66H92M62 71H88" stroke="${W}" stroke-width="2.4"/>` + star(75, 24, 6, '#FBD116') + [[58, 30], [92, 30], [52, 40], [98, 40]].map(([x, y]) => star(x, y, 3.4, '#FBD116')).join(''),
  MAD: () => rect(0, 0, 150, 50, '#FC3D32') + rect(0, 50, 150, 50, '#007E3A') + rect(0, 0, 50, 100, W),
  MAR: () => bg('#C1272D') + `<path d="${starPath(75, 52, 22)}" fill="none" stroke="#006233" stroke-width="5" stroke-linejoin="miter"/>`,
  MAS: () => stripes(14, '#CC0001', W) + rect(0, 0, 75, 57.1, '#010066') + cres(30, 28.5, 18, '#FC0', '#010066', 5.5, 15.5) + star(54, 28.5, 12, '#FC0', 14, 0.45),
  MDA: () => V('#0046AE', '#FFD200', '#CC092F') + eagle(75, 50, 32, '#B07E2F') + shield(75, 54, 12, '#CC092F', null, ''),
  MDV: () => bg('#D21034') + rect(25, 17, 100, 66, '#007E3A') + cres(80, 50, 18, W, '#007E3A', 7, 16),
  MEX: () => V('#006847', W, '#CE1126') + `<path d="M62 60A14 14 0 0 0 88 60" fill="none" stroke="#3A7728" stroke-width="3"/>` + path('M68 56C66 48 70 40 76 38C80 36 84 40 82 44C86 46 86 52 82 54L80 58H70Z', '#8C5A2B') + path('M66 58H86V61H66Z', '#3A7728'),
  MKD: () => bg('#D20000') + `<g fill="#FFE600">${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; const ca = Math.cos(a), sa = Math.sin(a); return poly([[75 + 8 * Math.cos(a - 0.35), 50 + 8 * Math.sin(a - 0.35)], [75 + 120 * ca - 14 * sa, 50 + 120 * sa + 14 * ca], [75 + 120 * ca + 14 * sa, 50 + 120 * sa - 14 * ca], [75 + 8 * Math.cos(a + 0.35), 50 + 8 * Math.sin(a + 0.35)]], '#FFE600') }).join('')}</g>` + disc(75, 50, 14, '#D20000') + disc(75, 50, 11, '#FFE600'),
  MLI: () => V('#14B53A', '#FCD116', '#CE1126'),
  MLT: () => V(W, '#CF142B') + `<path d="M17 9V25M9 17H25" stroke="#9EA3A8" stroke-width="5"/>` + `<rect x="7" y="7" width="20" height="20" fill="none" stroke="#9EA3A8" stroke-width="1.2"/>`,
  MNE: () => bg('#C40308') + `<rect x="4" y="4" width="142" height="92" fill="none" stroke="#D4AF3A" stroke-width="6"/>` + eagle2(75, 50, 66, '#D4AF3A'),
  MNG: () => V('#DA2032', '#0066B3', '#DA2032') + disc(25, 30, 5, '#FFD900') + poly([[18, 38], [32, 38], [25, 42]], '#FFD900') + rect(18, 44, 14, 3, '#FFD900') + `<circle cx="25" cy="56" r="6" fill="none" stroke="#FFD900" stroke-width="2.6"/>` + rect(18, 66, 14, 3, '#FFD900') + rect(12, 40, 3, 32, '#FFD900') + rect(35, 40, 3, 32, '#FFD900'),
  MOZ: () => H('#007168', [W, 0.25], [K, 1], [W, 0.25], '#FCE100') + hoistTri(70, '#D21034') + star(24, 50, 13, '#FCE100') + rect(17, 49, 14, 6, K),
  MRI: () => H('#EA2839', '#1A206D', '#FFD500', '#00A551'),
  MSR: () => ensign('#012169', shield(112, 52, 34, '#4DA6E8', null, rect(-9, 2, 18, 10, '#2E7D32') + rect(-1, -9, 2, 16, '#6B4423'))),
  MTN: () => bg('#00A95C') + rect(0, 0, 150, 15, '#D01C1F') + rect(0, 85, 150, 15, '#D01C1F') + `<path d="M52 44A23 23 0 0 0 98 44" fill="none" stroke="#FFD700" stroke-width="7"/>` + star(75, 37, 9, '#FFD700'),
  MWI: () => H(K, '#CE1126', '#339E35') + `<path d="M50 33A25 25 0 0 1 100 33Z" fill="#CE1126"/>` + Array.from({ length: 15 }, (_, i) => { const a = Math.PI + ((i + 0.5) / 15) * Math.PI; return poly([[75 + 25 * Math.cos(a - 0.08), 33 + 25 * Math.sin(a - 0.08)], [75 + 31 * Math.cos(a), 33 + 31 * Math.sin(a)], [75 + 25 * Math.cos(a + 0.08), 33 + 25 * Math.sin(a + 0.08)]], '#CE1126') }).join(''),
  MYA: () => H('#FECB00', '#34B233', '#EA2839') + star(75, 54, 34, W),
  NAM: () => poly([[0, 0], [110, 0], [0, 75]], '#003580') + poly([[150, 25], [150, 100], [40, 100]], '#009543') + `<path d="M0 100L150 0" stroke="${W}" stroke-width="34"/><path d="M0 100L150 0" stroke="#D21034" stroke-width="24"/>` + sun(28, 24, 14, '#FFCE00', 12, 0.6) + disc(28, 24, 6, '#003580') + disc(28, 24, 4.8, '#FFCE00'),
  NCA: () => H('#0067C6', W, '#0067C6') + poly([[75, 38], [87, 60], [63, 60]], '#3B9E3B') + `<path d="M63 60L75 38L87 60Z" fill="none" stroke="#D4AF3A" stroke-width="1.8"/>` + ring(75, 52, 15, '#D4AF3A', 1.2),
  NCL: () => H('#0035AD', '#ED4135', '#00A04B') + disc(50, 50, 30, '#FAE600') + ring(50, 50, 30, K, 1.6) + rect(47, 26, 6, 48, K) + poly([[50, 28], [58, 40], [42, 40]], K),
  NED: () => H('#AE1C28', W, '#21468B'),
  NEP: () => bg('#E9EDF1') + `<path d="M30 6L112 48H58L112 96H30Z" fill="#DC143C" stroke="#003893" stroke-width="5" stroke-linejoin="miter"/>` + cres(52, 34, 9, W, '#DC143C', 0, 8, -3) + sun(52, 37, 7, W, 16, 0.6) + sun(52, 74, 10, W, 12, 0.62),
  NGA: () => V('#008751', W, '#008751'),
  NIG: () => H('#E05206', W, '#0DB02B') + disc(75, 50, 10, '#E05206'),
  NIR: () => bg(W) + cross('#CC0000', 18) + star(75, 50, 18, W, 6, 0.55) + path('M71 58V48L69 44L71 42L73 46V40H75V46V40H77V46V41H79V48L81 45L82 47L79 55V58Z', '#CC0000') + path('M66 26L68 20L72 24L75 18L78 24L82 20L84 26Z', '#E4B53A'),
  NOR: () => nordic('#BA0C2F', W, '#00205B'),
  NZL: () => ensign('#012169', [[112, 82, 8], [112, 22, 7], [94, 44, 7], [131, 38, 6]].map(([x, y, r]) => star(x, y, r + 1.8, W) + star(x, y, r, '#C8102E')).join('')),
  OMA: () => H(W, '#DB161B', '#008000') + rect(0, 0, 42, 100, '#DB161B') + `<path d="M12 10L30 26M30 10L12 26" stroke="${W}" stroke-width="3"/>` + rect(19.5, 8, 3, 18, W),
  PAK: () => bg('#01411C') + rect(0, 0, 37.5, 100, W) + cres(95, 52, 26, W, '#01411C', 6, 23, -6) + star(108, 36, 8, W, 5, 0.382, 0.5),
  PAN: () => rect(0, 0, 75, 50, W) + rect(75, 0, 75, 50, '#DA121A') + rect(0, 50, 75, 50, '#072357') + rect(75, 50, 75, 50, W) + star(37.5, 25, 11, '#072357') + star(112.5, 75, 11, '#DA121A'),
  PAR: () => H('#D52B1E', W, '#0038A8') + ring(75, 50, 12, '#3A7728', 2.4) + star(75, 50, 5.5, '#FEDD00'),
  PER: () => V('#D91023', W, '#D91023'),
  PHI: () => H('#0038A8', '#CE1126') + hoistTri(86.6, W) + sun(29, 50, 14, '#FCD116', 8, 0.5) + disc(29, 50, 7, '#FCD116') + star(8, 11, 4.4, '#FCD116') + star(8, 89, 4.4, '#FCD116') + star(76, 50, 4.4, '#FCD116'),
  PLE: () => H(K, W, '#009736') + hoistTri(60, '#EE2A35'),
  PNG: () => poly([[0, 0], [150, 0], [150, 100]], '#CE1126') + poly([[0, 0], [150, 100], [0, 100]], K) + [[38, 84, 6], [38, 46, 6], [24, 64, 6], [52, 60, 5], [42, 70, 3.5]].map(([x, y, r]) => star(x, y, r, W)).join('') + path('M96 40C104 26 120 24 126 30C120 30 116 34 118 40C126 40 132 46 130 52C122 46 112 48 104 56C100 50 96 46 96 40Z', '#FCD116'),
  POL: () => H(W, '#DC143C'),
  POR: () => rect(0, 0, 60, 100, '#046A38') + rect(60, 0, 90, 100, '#DA291C') + ring(60, 50, 18, '#FFE900', 3.4) + `<ellipse cx="60" cy="50" rx="18" ry="6" fill="none" stroke="#FFE900" stroke-width="2"/>` + `<path d="M60 32V68" stroke="#FFE900" stroke-width="2"/>` +
    `<path d="M51 40H69V54C69 60 64 63 60 64C56 63 51 60 51 54Z" fill="${W}" stroke="#DA291C" stroke-width="2.4"/>` + rect(58, 45, 4, 4, '#002D72') + rect(54, 50, 4, 4, '#002D72') + rect(62, 50, 4, 4, '#002D72') + rect(58, 55, 4, 4, '#002D72'),
  PRK: () => H(['#024FA2', 6], [W, 1], ['#ED1C27', 15], [W, 1], ['#024FA2', 6]) + disc(52, 50, 16, W) + star(52, 50, 15, '#ED1C27'),
  PUR: () => stripes(5, '#ED0000', W) + hoistTri(86.6, '#0050F0') + star(28, 50, 11, W),
  QAT: () => bg('#8A1538') + poly([[0, 0], [38, 0], ...Array.from({ length: 9 }, (_, i) => [[56, (i + 0.5) * (100 / 9)], [38, (i + 1) * (100 / 9)]]).flat(), [0, 100]], W),
  ROU: () => V('#002B7F', '#FCD116', '#CE1126'),
  RSA: () => bg(W) + rect(0, 0, 150, 33.3, '#E03C31') + rect(0, 66.7, 150, 33.3, '#001489') + `<path d="M0 0L66 50L0 100M66 50H150" fill="none" stroke="${W}" stroke-width="34"/><path d="M0 0L66 50L0 100M66 50H150" fill="none" stroke="#007749" stroke-width="20"/>` +
    poly([[0, 13], [49, 50], [0, 87]], '#FFB81C') + poly([[0, 20], [40, 50], [0, 80]], K),
  RUS: () => H(W, '#0039A6', '#D52B1E'),
  RWA: () => H(['#00A1DE', 2], '#FAD201', '#20603D') + sun(122, 24, 14, '#FAD201', 24, 0.66) + disc(122, 24, 7.5, '#00A1DE') + disc(122, 24, 6, '#FAD201'),
  SAM: () => bg('#CE1126') + rect(0, 0, 75, 50, '#002B7F') + star(37, 10, 5.5, W) + star(22, 25, 5.5, W) + star(52, 22, 5.5, W) + star(37, 40, 6.5, W) + star(46, 31, 3.4, W),
  SCO: () => bg('#005EB8') + saltire(W, 18),
  SDN: () => H('#D21034', W, K) + hoistTri(50, '#007229'),
  SEN: () => V('#00853F', '#FDEF42', '#E31B23') + star(75, 50, 13, '#00853F'),
  SEY: () => poly([[0, 100], [0, 0], [50, 0]], '#003F87') + poly([[0, 100], [50, 0], [100, 0]], '#FCD856') + poly([[0, 100], [100, 0], [150, 0], [150, 33]], '#D62828') + poly([[0, 100], [150, 33], [150, 67]], W) + poly([[0, 100], [150, 67], [150, 100]], '#007A3D'),
  SGP: () => H('#EF3340', W) + cres(30, 25, 15, W, '#EF3340', 6, 14) + [[42, 15], [34, 21], [50, 21], [37, 31], [47, 31]].map(([x, y]) => star(x, y, 3.2, W)).join(''),
  SKN: () => poly([[0, 0], [150, 0], [0, 100]], '#009E49') + poly([[150, 0], [150, 100], [0, 100]], '#CE1126') + `<path d="M0 100L150 0" stroke="#FCD116" stroke-width="34"/><path d="M0 100L150 0" stroke="${K}" stroke-width="24"/>` + star(52, 65, 8, W, 5, 0.382, -0.59) + star(98, 35, 8, W, 5, 0.382, -0.59),
  SLE: () => H('#1EB53A', W, '#0072C6'),
  SLV: () => H('#0047AB', W, '#0047AB') + poly([[75, 38], [87, 59], [63, 59]], '#3B9E3B') + ring(75, 51, 14, '#D4AF3A', 1.4),
  SMR: () => H(W, '#5EB6E4') + shield(75, 50, 30, '#5EB6E4', '#D4AF3A', rect(-6, -5, 3, 8, W) + rect(-1.5, -8, 3, 11, W) + rect(3, -5, 3, 8, W)),
  SOL: () => poly([[0, 0], [150, 0], [0, 100]], '#0051BA') + poly([[150, 0], [150, 100], [0, 100]], '#215B33') + diagBand('#FCD116', 10) + [[16, 14], [44, 14], [30, 26], [16, 38], [44, 38]].map(([x, y]) => star(x, y, 5.5, W)).join(''),
  SOM: () => bg('#4189DD') + star(75, 52, 22, W),
  SRB: () => H('#C6363C', '#0C4076', W) + shield(50, 42, 30, '#C6363C', '#D4AF3A', eagle2(0, 0, 18, W)) + path('M42 24L45 19L50 22L55 19L58 24Z', '#D4AF3A'),
  SRI: () => bg('#FFBE29') + rect(8, 8, 18, 84, '#00534E') + rect(26, 8, 18, 84, '#EB7400') + rect(50, 8, 92, 84, '#8D153A') + path('M70 70V56C70 46 78 40 86 38C90 32 98 32 100 38L106 40L102 46C108 50 112 58 110 70H104V60L98 64V70H92V62H80V70Z', '#FFBE29') + rect(110, 36, 4, 30, '#FFBE29'),
  SSD: () => H(K, [W, 0.3], ['#DA121A', 1], [W, 0.3], '#078930') + hoistTri(60, '#0F47AF') + star(22, 50, 11, '#FCDD09'),
  STP: () => H('#12AD2B', ['#FFCE00', 1.6], '#12AD2B') + hoistTri(40, '#D21034') + star(75, 50, 9, K) + star(108, 50, 9, K),
  SUI: () => bg('#DA291C') + rect(66, 25, 18, 50, W) + rect(50, 41, 50, 18, W),
  SUR: () => H(['#377E3F', 2], [W, 1], ['#B40A2D', 4], [W, 1], ['#377E3F', 2]) + star(75, 51, 15, '#ECC81D'),
  SVK: () => H(W, '#0B4EA2', '#EE1C25') + `<path d="M34 30H66V54C66 64 56 70 50 72C44 70 34 64 34 54Z" fill="#EE1C25" stroke="${W}" stroke-width="2.6"/>` + `<path d="M50 36V60M43 42H57M45 49H55" stroke="${W}" stroke-width="3.2"/>` + path('M36 62C40 56 46 58 50 60C54 58 60 56 64 62C60 68 54 70 50 71C46 70 40 68 36 62Z', '#0B4EA2'),
  SVN: () => H(W, '#0000FF', '#FF0000') + `<path d="M28 18H52V36C52 44 44 48 40 49C36 48 28 44 28 36Z" fill="#0000FF" stroke="#FF0000" stroke-width="1.6"/>` + path('M30 40L36 30L40 36L44 30L50 40C46 44 34 44 30 40Z', W) + star(40, 23, 2.2, '#FFDD00', 6, 0.5),
  SWE: () => nordic('#006AA7', '#FECC02'),
  SWZ: () => H(['#3E5EB9', 3], ['#FFD900', 1], ['#B10C0C', 8], ['#FFD900', 1], ['#3E5EB9', 3]) + rect(28, 48.5, 94, 3, '#FFD900') + `<ellipse cx="75" cy="50" rx="26" ry="14" fill="${W}"/><path d="M49 50A26 14 0 0 0 101 50H75Z" fill="${K}"/><path d="M75 36A26 14 0 0 1 101 50H75Z" fill="${K}"/>`,
  SYR: () => H('#007A3D', W, K) + [55, 75, 95].map(x => star(x, 50, 7, '#CE1126')).join(''),
  TAH: () => H('#CE1126', [W, 2], '#CE1126') + disc(75, 50, 16, '#FFC221') + rect(59, 52, 32, 6, '#CE1126') + rect(59, 60, 32, 2.5, '#0E3C8C') + rect(59, 64, 32, 2.5, '#0E3C8C'),
  TAN: () => poly([[0, 0], [150, 0], [0, 100]], '#1EB53A') + poly([[150, 0], [150, 100], [0, 100]], '#00A3DD') + `<path d="M0 100L150 0" stroke="#FCD116" stroke-width="34"/><path d="M0 100L150 0" stroke="${K}" stroke-width="24"/>`,
  TCA: () => ensign('#012169', shield(112, 52, 34, '#F9D616', null, disc(-4, 4, 3, '#E4572E') + disc(4, -2, 2.4, '#E4572E'))),
  TGA: () => bg('#C10000') + rect(0, 0, 62, 50, W) + rect(26, 8, 10, 34, '#C10000') + rect(14, 20, 34, 10, '#C10000'),
  THA: () => H('#A51931', W, ['#2D2A4A', 2], W, '#A51931'),
  TJK: () => H('#CC0000', [W, 1.5], '#006600') + path('M66 54L68 44L72 48L75 40L78 48L82 44L84 54Z', '#F8C300') + Array.from({ length: 7 }, (_, i) => { const a = Math.PI + ((i + 0.5) / 7) * Math.PI; return star(75 + 18 * Math.cos(a), 54 + 18 * Math.sin(a), 2.6, '#F8C300') }).join(''),
  TKM: () => bg('#00843D') + rect(18, 0, 26, 100, '#A1232B') + [10, 28, 46, 64, 82].map(y => poly([[31, y], [40, y + 7], [31, y + 14], [22, y + 7]], '#E0A230')).join('') + cres(66, 26, 13, W, '#00843D', 6, 12) + [[80, 14], [86, 22], [80, 30], [92, 30], [86, 38]].map(([x, y]) => star(x, y, 3, W)).join(''),
  TLS: () => bg('#DC241F') + poly([[0, 0], [75, 50], [0, 100]], '#FFC726') + poly([[0, 0], [50, 50], [0, 100]], K) + star(18, 50, 11, W, 5, 0.382, -0.5),
  TOG: () => stripes(5, '#006A4E', '#FFCE00') + rect(0, 0, 60, 60, '#D21034') + star(30, 30, 15, W),
  TPE: () => bg(W) + [0, 1, 2, 3, 4].map(i => `<circle cx="${f1(75 + 13 * Math.cos(-Math.PI / 2 + i * 1.2566))}" cy="${f1(46 + 13 * Math.sin(-Math.PI / 2 + i * 1.2566))}" r="10" fill="${W}" stroke="#CE1126" stroke-width="3"/>`).join('') + disc(75, 46, 9, '#0B3D91') + star(75, 46, 7, W, 12, 0.6) + rect(55, 72, 40, 3.2, '#CE1126'),
  TRI: () => bg('#DA1A35') + `<path d="M0 0L150 100" stroke="${W}" stroke-width="40"/><path d="M0 0L150 100" stroke="${K}" stroke-width="30"/>`,
  TUN: () => bg('#E70013') + disc(75, 50, 25, W) + cres(75, 50, 19, '#E70013', W, 5, 15) + star(81, 50, 9, '#E70013', 5, 0.382, Math.PI / 2),
  TUR: () => bg('#E30A17') + cres(56, 50, 25, W, '#E30A17', 6.25, 20) + star(83, 50, 12.5, W, 5, 0.382, Math.PI / 2),
  UAE: () => H('#00732F', W, K) + rect(0, 0, 37.5, 100, '#FF0000'),
  UGA: () => stripes(6, K, '#FCDC04') + rect(0, 33.3, 150, 16.7, '#D90000') + rect(0, 83.3, 150, 16.7, '#D90000') + disc(75, 50, 18, W) + path('M70 64L74 52C68 50 66 42 72 38C76 34 82 38 80 42L86 44L80 46L78 52L82 64Z', '#9CA69C') + disc(73, 37, 3, '#D90000'),
  UKR: () => H('#0057B7', '#FFD700'),
  URU: () => stripes(9, W, '#0038A8') + rect(0, 0, 55.6, 55.6, W) + sun(27.8, 27.8, 20, '#FCD116', 16, 0.6) + disc(27.8, 27.8, 9, '#FCD116') + ring(27.8, 27.8, 9, '#7B3F00', 0.8),
  USA: () => stripes(13, '#B31942', W) + rect(0, 0, 60, 53.8, '#0A3161') + Array.from({ length: 5 }, (_, r) => Array.from({ length: r % 2 ? 5 : 6 }, (_, c) => star(r % 2 ? 10 + c * 10 : 5 + c * 10, 6 + r * 10.4, 3.1, W)).join('')).join(''),
  UZB: () => H(['#0099B5', 10], ['#CE1126', 0.7], [W, 10], ['#CE1126', 0.7], ['#1EB53A', 10]) + cres(24, 16, 10, W, '#0099B5', 4, 8.5) + [[40, 10], [48, 10], [56, 10], [44, 18], [52, 18], [60, 18], [56, 26], [48, 26], [40, 26]].map(([x, y]) => star(x, y, 2.2, W)).join(''),
  VAN: () => rect(0, 0, 150, 50, '#D21034') + rect(0, 50, 150, 50, '#009543') + `<path d="M0 0L62 50L0 100M62 50H150" fill="none" stroke="${K}" stroke-width="20"/><path d="M0 0L62 50L0 100M62 50H150" fill="none" stroke="#FDCE12" stroke-width="10"/>` + poly([[0, 10], [50, 50], [0, 90]], K) + `<path d="M12 40C24 34 30 46 22 54C16 60 24 66 30 60" fill="none" stroke="#FDCE12" stroke-width="3.4"/>`,
  VEN: () => H('#FFCC00', '#00247D', '#CF142B') + Array.from({ length: 8 }, (_, i) => { const a = Math.PI + ((i + 0.5) / 8) * Math.PI; return star(75 + 22 * Math.cos(a), 62 + 22 * Math.sin(a), 3.4, W) }).join(''),
  VGB: () => ensign('#012169', shield(112, 52, 34, '#00843D', '#E4B53A', disc(0, -3, 3.4, W) + rect(-1, 0, 2, 9, W))),
  VIE: () => bg('#DA251D') + star(75, 52, 30, '#FFFF00'),
  VIN: () => V('#002674', ['#FCD022', 2], '#009E60') + poly([[62, 30], [68, 40], [62, 50], [56, 40]], '#009E60') + poly([[88, 30], [94, 40], [88, 50], [82, 40]], '#009E60') + poly([[75, 52], [81, 62], [75, 72], [69, 62]], '#009E60'),
  VIR: () => bg(W) + eagle(75, 48, 52, '#F4C53D') + shield(75, 50, 16, '#002868', null, rect(-9, -11, 18, 5, '#002868')) + `<path d="M36 40V60M108 36L114 60L120 36" fill="none" stroke="#002868" stroke-width="3.4"/>`,
  WAL: () => H(W, '#00B140') + `<g fill="#D30731" stroke="#D30731" stroke-linecap="round" stroke-linejoin="round">` +
    // the dragon passant, facing the hoist: body, neck and head, the wing raised over the back, four legs (the near
    // foreleg lifted), the tail curled up over the rump to its arrowhead
    `<ellipse cx="80" cy="56" rx="24" ry="8.5" stroke="none"/>` +
    `<path d="M62 54C54 50 50 44 46 38" fill="none" stroke-width="9"/>` +
    `<path d="M34 37L42 30L47 26L48 31L52 34L48 40L40 41L44 44L36 43Z" stroke-width="1"/>` +
    `<path d="M66 50L70 22L76 30L82 18L88 28L96 16L98 30L104 26L94 50Z" stroke-width="1"/>` +
    `<path d="M60 58L50 58L46 52M68 62L64 74L58 75M92 61L96 73L90 75M100 57L108 69L104 72" fill="none" stroke-width="4.6"/>` +
    `<path d="M102 54C118 56 126 42 116 34C110 30 104 36 110 40" fill="none" stroke-width="3.6"/>` +
    `<path d="M106 38L114 42L106 45Z" stroke-width="1"/></g>`,
  YEM: () => H('#CE1126', W, K),
  ZAM: () => bg('#198A00') + rect(96, 46, 18, 54, '#DE2010') + rect(114, 46, 18, 54, K) + rect(132, 46, 18, 54, '#EF7D00') + eagle(122, 26, 34, '#EF7D00'),
  ZIM: () => H('#006400', '#FFD200', '#D40000', K, '#D40000', '#FFD200', '#006400') + poly([[0, 0], [62, 50], [0, 100]], K) + poly([[0, 4], [57, 50], [0, 96]], W) + star(18, 50, 13, '#D40000') + path('M14 58V46L18 40L22 44V58Z', '#FFD200'),
}
// Georgia's four small crosses (bolnur-katskhuri cut down to plain crosses)
function cross2(x, y) { return rect(x - 2.4, y - 10, 4.8, 20, '#FF0000') + rect(x - 10, y - 2.4, 20, 4.8, '#FF0000') }
// Korea's trigrams: bars along a direction, 1 a whole bar, 0 a broken one
function trigram(cx, cy, deg, bits) {
  let o = `<g transform="translate(${cx} ${cy}) rotate(${f1(deg)})">`
  bits.forEach((b, i) => { const y = -9 + i * 7.2; o += b ? rect(-12, y, 24, 4.4, K) : rect(-12, y, 10.6, 4.4, K) + rect(1.4, y, 10.6, 4.4, K) })
  return o + '</g>'
}
// a pentagram's lines (Morocco's seal)
function starPath(cx, cy, r) {
  const p = i => { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; return `${f1(cx + r * Math.cos(a))} ${f1(cy + r * Math.sin(a))}` }
  return `M${p(0)}L${p(1)}L${p(2)}L${p(3)}L${p(4)}Z`
}
// the old codes an old save may carry: the successor's flag
const ALIAS = { FRG: 'GER', URS: 'RUS', YUG: 'SRB', SCG: 'SRB', TCH: 'CZE', GDR: 'GER', ZAI: 'COD' }

// The flag's drawing on the 150 x 100 box: its own design, or (a code it doesn't know) its two colours in halves
export function flagArt(code, colors) {
  const c = String(code ?? '').toUpperCase()
  const fn = FLAGS[c] ?? FLAGS[ALIAS[c]]
  if (fn) return fn()
  const a = colors?.[0] ?? '#5b6672', b = colors?.[1] ?? '#c9d1d9'
  return H(a, b)
}
export const hasFlag = code => !!(FLAGS[String(code ?? '').toUpperCase()] ?? FLAGS[ALIAS[String(code ?? '').toUpperCase()]])
