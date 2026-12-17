// The Chalkboard build stage (cosmetics stg-chalk; components/app/StageBackdrop.jsx): a coach's slate behind the
// figure, a play drawn on it in chalk for each sport, an older one half erased under it, the board smudged from the
// eraser. Low contrast on purpose: it sits behind the figure and the trait cards. Hand-drawn wobble is seeded, so a
// re-run gives the same boards. No team names, no marks.
//   node scripts/brand/stage-chalk.mjs
//   -> public/stages/chalk-{nfl,bucket,soccer,baseball}.webp (1440x900)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sharp = createRequire(path.join(root, 'package.json'))('sharp')
const OUT = path.join(root, 'public/stages')
fs.mkdirSync(OUT, { recursive: true })

const W = 1600, H = 1000, OW = 1440, OH = 900
const SLATE = '#1c2523'

// a seeded random, one per board
const rng = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
let R = rng(1)
const j = (n = 1) => (R() * 2 - 1) * n
const f = n => n.toFixed(1)

// a smooth line through points (Catmull-Rom), each inner point nudged a little: a hand, not a ruler
const smooth = (pts, wob = 3) => {
  const p = pts.map((q, i) => (i === 0 || i === pts.length - 1 ? q : [q[0] + j(wob), q[1] + j(wob)]))
  let d = `M${f(p[0][0])},${f(p[0][1])}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`
  }
  return d
}
// a straight stroke, split so it can wander a pixel or two
const line = (a, b, wob = 1.5) => {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 70))
  return smooth(Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]), wob)
}
// corners kept sharp: one stroke a side
const poly = pts => pts.slice(1).map((p, i) => line(pts[i], p, 1.2))
// a circle drawn in one go: it starts anywhere and runs a little past where it began
const ring = (cx, cy, r) => {
  const a0 = R() * Math.PI * 2, sweep = Math.PI * 2 * (1.06 + R() * 0.06), n = 14
  return smooth(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + sweep * i / n, rr = r * (1 + j(0.05)); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] }), 0.5)
}
const arc = (cx, cy, r, a0, a1, n = 24) => smooth(Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] }), 1.5)
const ex = (cx, cy, s = 17) => [line([cx - s + j(2), cy - s + j(2)], [cx + s + j(2), cy + s + j(2)]), line([cx + s + j(2), cy - s + j(2)], [cx - s + j(2), cy + s + j(2)])]
// the arrowhead at the end of a run: two short strokes back off its last heading
const head = (pts, s = 22) => {
  const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1]
  const a = Math.atan2(y2 - y1, x2 - x1)
  return [0.5, -0.5].map(k => line([x2, y2], [x2 - Math.cos(a + k + j(0.08)) * s, y2 - Math.sin(a + k + j(0.08)) * s], 0.5))
}
// a run, a pass (dashed), a screen (ends in a bar), a dribble (a zigzag)
const run = pts => [smooth(pts), ...head(pts)]
const pass = pts => [{ d: smooth(pts, 1.5), dash: true }, ...head(pts)]
const screen = pts => {
  const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1], a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2
  return [smooth(pts), line([x2 + Math.cos(a) * 22, y2 + Math.sin(a) * 22], [x2 - Math.cos(a) * 22, y2 - Math.sin(a) * 22], 0.5)]
}
const dribble = (a, b) => {
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), px = -Math.sin(ang), py = Math.cos(ang)
  const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = i === 0 || i === n ? 0 : (i % 2 ? 11 : -11); return [a[0] + (b[0] - a[0]) * t + px * w, a[1] + (b[1] - a[1]) * t + py * w] })
  return [smooth(pts, 1), ...head([pts[n - 1], b])]
}
// a numbered spot (basketball's 1 to 5): the digit in a circle, drawn as strokes
const DIGIT = {
  1: 'M0.12,0.26 L0.34,0.04 L0.34,1',
  2: 'M0.04,0.26 Q0.28,-0.06 0.5,0.18 Q0.64,0.44 0.04,1 L0.62,0.98',
  3: 'M0.04,0.1 Q0.52,-0.08 0.52,0.24 Q0.52,0.44 0.2,0.48 Q0.62,0.54 0.56,0.78 Q0.46,1.06 0.02,0.9',
  4: 'M0.46,1 L0.46,0.02 L0.02,0.66 L0.62,0.66',
  5: 'M0.56,0.02 L0.12,0.02 L0.08,0.46 Q0.56,0.34 0.58,0.7 Q0.56,1.02 0.04,0.92',
}
const num = (n, cx, cy) => [ring(cx, cy, 25), { d: DIGIT[n], tf: `translate(${f(cx - 8 + j(1))},${f(cy - 13 + j(1))}) scale(26)`, w: 4.4 / 26 }]
const oh = (cx, cy) => ring(cx, cy, 19)

// ── the four boards: { now: strokes of today's play, old: strokes of the half-erased one under it } ─────────────
const BOARDS = {
  nfl: () => {
    const now = [], old = []
    now.push({ d: line([170, 600], [1430, 600], 1), dash: true })   // the line of scrimmage
    const ol = [660, 730, 800, 870, 940]
    for (const x of ol) { now.push(oh(x, 640)); now.push(line([x, 619], [x + j(2), 594]), line([x - 14, 594], [x + 14, 594], 0.5)) }   // the line, in pass pro
    now.push(oh(1015, 646), oh(800, 718), oh(800, 802), oh(300, 640), oh(1170, 664), oh(1300, 646))
    for (const [x, y] of [[640, 556], [760, 560], [850, 560], [975, 556], [690, 470], [820, 456], [965, 470], [338, 540], [1262, 536], [620, 292], [1110, 280]]) now.push(...ex(x, y))
    now.push(...run([[300, 618], [298, 470], [305, 380], [420, 290], [565, 200]]))     // the post
    now.push(...run([[1300, 624], [1302, 500], [1300, 440], [1330, 470], [1365, 505]])) // the comeback
    now.push(...run([[1170, 642], [1172, 500], [1168, 430], [1050, 410], [905, 392]]))  // the dig
    now.push(...run([[1015, 624], [1020, 470], [1030, 360], [1040, 250]]))               // the seam
    now.push(...run([[782, 806], [700, 806], [610, 760], [520, 700], [455, 664]]))       // the swing
    now.push(...run([[965, 490], [985, 545], [1000, 600], [990, 618]]))                  // the blitz
    now.push({ d: smooth([[1128, 296], [1180, 330], [1215, 375], [1235, 430]], 2), dash: true }, ...head([[1215, 375], [1235, 430]]))
    // last week's play, mostly wiped
    for (const x of [150, 210, 270, 330, 390]) old.push(oh(x, 170))
    old.push(...run([[150, 150], [140, 80], [230, 40]]), ...run([[390, 150], [470, 90], [520, 90]]))
    for (const x of [1250, 1320, 1390]) old.push(...ex(x, 870, 14))
    old.push(...run([[1250, 850], [1200, 780], [1140, 760]]))
    return { now, old }
  },
  bucket: () => {
    const now = [], old = []
    const hx = 800, hy = 166
    now.push(line([200, 40], [1400, 40], 1))                                           // the baseline
    now.push(line([764, 134], [836, 134], 0.5), ring(hx, hy, 18))                        // the board and the rim
    now.push(smooth([[608, 40], [608, 270], [608, 496]], 1.5), smooth([[992, 40], [992, 270], [992, 496]], 1.5), line([608, 496], [992, 496]))   // the lane
    now.push(arc(800, 496, 144, 0, 180, 16), { d: arc(800, 496, 144, 180, 360, 16), dash: true })                                              // the circle
    now.push(arc(hx, hy, 96, 10, 170, 10))                                              // under the rim
    now.push(line([272, 40], [272, 381]), line([1328, 40], [1328, 381]), arc(hx, hy, 570, 158, 22, 36))   // the arc
    now.push(...num(1, 800, 850), ...num(2, 300, 560), ...num(3, 1300, 560), ...num(4, 620, 300), ...num(5, 980, 300))
    now.push(...screen([[970, 326], [930, 520], [880, 700], [858, 795]]))                // 5 up to screen for 1
    now.push(...dribble([826, 840], [1060, 700]))                                        // 1 off it
    now.push(...run([[850, 812], [830, 650], [815, 520], [808, 420]]))                   // 5 rolls
    now.push(...pass([[1080, 688], [1190, 620], [1272, 572]]))                           // the kick to 3
    now.push(...run([[300, 534], [330, 380], [380, 250], [470, 180], [560, 150]]))       // 2 cuts baseline
    now.push(...screen([[600, 320], [520, 360], [440, 420]]))                            // 4 screens for him
    // the old set, mostly wiped
    for (const [x, y] of [[140, 820], [230, 900], [330, 860]]) old.push(oh(x, y))
    old.push(...run([[140, 800], [170, 720], [260, 690]]), ...pass([[230, 880], [320, 800], [420, 770]]))
    for (const [x, y] of [[1300, 820], [1390, 880]]) old.push(...ex(x, y, 14))
    return { now, old }
  },
  soccer: () => {
    const now = [], old = []
    now.push(line([120, 50], [1480, 50], 1))                                            // the goal line
    now.push(...poly([[727, 50], [727, 22], [873, 22], [873, 50]]))                  // the goal
    now.push(...poly([[397, 50], [397, 380], [1203, 380], [1203, 50]]))                // the box
    now.push(...poly([[617, 50], [617, 160], [983, 160], [983, 50]]))                  // the six
    now.push(ring(800, 270, 4), arc(800, 270, 183, 37, 143, 12))                         // the spot and the D
    for (const [x, y] of [[560, 430], [720, 446], [880, 446], [1040, 430], [800, 110], [700, 640], [930, 650]]) now.push(...ex(x, y))
    for (const [x, y] of [[800, 560], [380, 520], [1220, 520], [620, 730], [980, 730], [800, 830]]) now.push(oh(x, y))
    now.push(...run([[380, 498], [440, 420], [500, 350], [560, 300]]))                   // the winger inside
    now.push(...pass([[978, 708], [1080, 640], [1200, 540]]))                            // out to the right
    now.push(...dribble([1232, 498], [1270, 268]))                                       // down the line
    now.push(...pass([[1262, 250], [1150, 200], [980, 220], [862, 250]]))                // the cross
    now.push(...run([[800, 538], [780, 420], [760, 320], [742, 226]]))                   // the near-post run
    now.push(...run([[620, 708], [640, 600], [670, 500], [690, 430]]))                   // the late run
    for (const x of [1260, 1330, 1400]) old.push(oh(x, 880))
    old.push(...pass([[1260, 860], [1320, 800], [1400, 780]]), ...run([[1400, 860], [1440, 790], [1460, 720]]))
    for (const [x, y] of [[150, 860], [220, 920]]) old.push(...ex(x, y, 14))
    return { now, old }
  },
  baseball: () => {
    const now = [], old = []
    const home = [800, 880], first = [1029, 651], second = [800, 422], third = [571, 651]
    now.push(line(home, [1420, 260], 1.2), line(home, [180, 260], 1.2))                 // the foul lines
    now.push(line(first, second), line(second, third))                                  // the bags
    for (const [x, y] of [first, second, third]) now.push(...poly([[x, y - 13], [x + 13, y], [x, y + 13], [x - 13, y], [x, y - 13]]))
    now.push(...poly([[784, 870], [816, 870], [816, 884], [800, 896], [784, 884], [784, 870]]))   // the plate
    now.push(ring(800, 662, 34), arc(800, 662, 360, 200, 340, 28))                      // the mound and the infield
    now.push(arc(800, 880, 860, 228, 312, 30))                                          // the fence
    for (const [x, y] of [[800, 662], [800, 936], [1095, 596], [930, 450], [655, 452], [530, 600], [330, 230], [800, 120], [1270, 230]]) now.push(...ex(x, y))
    now.push(oh(988, 622))                                                              // a runner on, leading off
    now.push(...run([[545, 618], [600, 700], [660, 785]]))                              // third charges
    now.push(...run([[1084, 622], [1030, 700], [960, 785]]))                            // first charges
    now.push(...run([[800, 690], [802, 740], [790, 790]]))                              // the pitcher off the mound
    now.push(...run([[674, 446], [730, 430], [776, 424]]))                              // short covers second
    now.push(...run([[948, 470], [1000, 540], [1030, 628]]))                             // second covers first
    for (const [x, y] of [[150, 880], [220, 830], [300, 900]]) old.push(...ex(x, y, 14))
    old.push(...run([[150, 860], [200, 760], [280, 720]]), ...run([[1380, 900], [1330, 800], [1250, 760]]))
    return { now, old }
  },
}

// the chalk: a rough, broken edge (displaced, then dusted by a noise mask)
const defs = seed => `
  <filter id="chalk" x="-2%" y="-2%" width="104%" height="104%" filterUnits="objectBoundingBox">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="${seed + 9}" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -0.9" result="ga"/>
    <feComposite in="d" in2="ga" operator="in"/>
  </filter>
  <filter id="dust" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.006" numOctaves="4" seed="${seed + 3}" result="c"/>
    <feColorMatrix in="c" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.2 0 0 0 -0.065"/>
  </filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="1" seed="${seed + 5}" result="c"/>
    <feColorMatrix in="c" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.16 0 0 0 -0.06"/>
  </filter>
  <filter id="soft"><feGaussianBlur stdDeviation="14"/></filter>`

const strokes = (list, op, w = 5) => list.flat().map(s => {
  const o = typeof s === 'string' ? { d: s } : s
  const sw = o.w ?? w
  return `<path d="${o.d}"${o.tf ? ` transform="${o.tf}"` : ''} fill="none" stroke="#eef3ef" stroke-opacity="${op}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${sw * 4} ${sw * 3.4}"` : ''}/>`
}).join('\n')

const board = (sport, seed) => {
  R = rng(seed)
  const { now, old } = BOARDS[sport]()
  // the eraser's swipes: long, soft, slightly tilted bands of leftover dust
  const swipes = Array.from({ length: 7 }, () => {
    const x = 100 + R() * 1400, y = 80 + R() * 840, w = 260 + R() * 420, h = 40 + R() * 50, a = j(12)
    return `<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}" transform="rotate(${f(a)} ${f(x)} ${f(y)})" fill="#fff" fill-opacity="${f(0.02 + R() * 0.025)}"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${defs(seed)}</defs>
  <rect width="${W}" height="${H}" fill="${SLATE}"/>
  <rect width="${W}" height="${H}" filter="url(#dust)"/>
  <g filter="url(#soft)">${swipes}</g>
  <g filter="url(#soft)" opacity="0.22">${strokes(old, 0.5, 9)}</g>
  <g filter="url(#chalk)">${strokes(old, 0.07)}</g>
  <g filter="url(#chalk)">${strokes(now, 0.3)}${strokes(now.map(s => (typeof s === 'string' ? s : s)), 0.12, 9)}</g>
  <rect width="${W}" height="${H}" filter="url(#grain)"/>
</svg>`
}

const SEEDS = { nfl: 11, bucket: 23, soccer: 37, baseball: 41 }
for (const [sport, seed] of Object.entries(SEEDS)) {
  const svg = board(sport, seed)
  const out = path.join(OUT, `chalk-${sport}.webp`)
  await sharp(Buffer.from(svg)).resize(OW, OH).webp({ quality: 72, effort: 6 }).toFile(out)
  console.log(out, fs.statSync(out).size)
}
