// Candidate looks for the clean app's jersey icon (owner 11-29: "create 3 new styles again"). The app now draws
// 'diecut-clean' (owner 11-29: "I like A"): lib/jerseyArt.js sets it in every player picture through dieCutJersey.
//
//   sticker  DIE-CUT   the jersey as a vinyl sticker: flat colour, one flat shade, a thick white die-cut border with a
//                      hard offset shadow, set at a slight tilt
//   pro      PRO CUT   front on, flat illustrated: an ink outline, a darker shoulder yoke (a tank's side panels),
//                      sleeve cuffs with the team's stripes, hard-edged cel shade
//   folded   FOLDED    the jersey folded on a shelf like a team store's stack: a ribbed retro collar, the hem turned
//                      up, the sides creased back, a flat mesh pattern on the cloth (large sizes only)
//
// Same kits as the current art (lib/kitData.js through jerseyArt's kitOf: colours, collar, sleeve stripes, the
// number's colour and its outlines) and the same sewn number face (lib/artType.js). Only colours, stripes and the
// number: no logos, no wordmarks. A plain SVG string, 200 × 200; drawn at 60px or under (the slot card's 40px) the
// fine detail drops and the number grows, by a media query on the picture's own size.
import { kitOf, chestOn, CHEST } from './jerseyArt.js'
import { word } from './artType.js'

const hex = c => {
  let s = String(c || '').trim().replace('#', '')
  if (s.length === 3) s = s.split('').map(x => x + x).join('')
  return /^[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : null
}
const rgb = c => { const h = hex(c); return h ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [128, 128, 128] }
const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const dist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const shade = (c, k) => toHex(rgb(c).map(v => v * k))
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)) }
const f1 = n => (Math.round(n * 10) / 10).toString()

// a colour a step darker on the cloth (a black kit steps up to charcoal instead, so the panel still shows)
const deeper = (c, k = 0.78) => lum(c) < 0.03 ? mix(c, '#ffffff', 0.13) : lum(c) > 0.6 ? shade(c, 0.88) : shade(c, k)
// the ink line round the whole drawing
const ink = c => lum(c) < 0.03 ? '#000000' : mix(c, '#000000', lum(c) > 0.6 ? 0.55 : 0.62)

// Sleeve stripes: bands parallel to the cuff [[ax, ay], [bx, by]], from the cuff up, drawn inside the sleeve's clip
function sleeveBands(kit, cuff, k = 1, start = 4.5) {
  const [kind, ...cols] = kit.sleeve ?? ['none']
  if (kind === 'none' || !cols.length) return ''
  const [[ax, ay], [bx, by]] = cuff
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy)
  const ux = dx / len, uy = dy / len
  // up the sleeve, away from the cuff
  let nx = uy, ny = -ux
  if (ny > 0 || (ny === 0 && nx * (100 - ax) < 0)) { nx = -nx; ny = -ny }
  const p = (t, o) => `${f1(ax + ux * t + nx * o)} ${f1(ay + uy * t + ny * o)}`
  const band = (s, w, col) => `<path d="M${p(-20, s)}L${p(len + 20, s)}L${p(len + 20, s + w)}L${p(-20, s + w)}Z" fill="${col}"/>`
  if (kind === 'loops') return band(28 * k, 4 * k, cols[0]) + band(36 * k, 4 * k, cols[0])
  const three = cols.length >= 3
  const w = (three ? 3.4 : 4.6) * k
  let s = start * k, out = ''
  for (const col of cols) { out += band(s, w, col); s += w + (three ? 0 : 3) * k }
  return out
}

// the number's colours as the current art sews it: the face, its outline (the trim, else a deeper body), the outer one
function numberOpts(kit) {
  const trim = kit.line ?? (contrast(kit.collar, kit.body) > 1.4 ? kit.collar : null)
  return { fill: kit.num, line: trim && dist(trim, kit.num) > 40 ? trim : shade(kit.body, 0.5), line2: kit.line2 ?? null }
}

// the number twice: the sewn one for large sizes, a heavier, bigger one for the slot card
function number(kit, n, [cx, cy, h, w], u, { small = [cx, cy + 3, h * 1.24, w * 1.2], lwL = 3.6, lwS = 5, shadow = 0, bevel = true } = {}) {
  if (!n) return ''
  const o = numberOpts(kit)
  return `<g class="${u}L">${word('num', n, cx, cy, h, w, { ...o, bold: 2.2, lw: lwL, lw2: 2.6, track: 4, shadow, bevel, id: u + 'nl' })}</g>` +
    `<g class="${u}S">${word('num', n, small[0], small[1], small[2], small[3], { ...o, bold: 2.8, lw: lwS, lw2: 3.4, track: 4, id: u + 'ns' })}</g>`
}
const sizeStyle = u => `<style>.${u}S{display:none}@media (max-width:60px),(max-height:60px){.${u}L{display:none}.${u}S{display:inline}}</style>`

// ── 1 · DIE-CUT ─────────────────────────────────────────────────────────────────────────────────────────────────
const STK = {
  tee: {
    body: 'M74 22L45 30Q31 34 25 48L13 82Q25 92 41 95L51 77V179Q51 186 58 186H142Q149 186 149 179V77L159 95Q175 92 187 82L175 48Q169 34 155 30L126 22Q100 40 74 22Z',
    sleeves: ['M45 30Q31 34 25 48L13 82Q25 92 41 95L51 77Q51 50 60 26Z', 'M155 30Q169 34 175 48L187 82Q175 92 159 95L149 77Q149 50 140 26Z'],
    cuffs: [[[13, 82], [41, 95]], [[159, 95], [187, 82]]],
    hole: 'M74 22Q100 12 126 22L100 50Z', collar: 'M73 21L100 51L127 21',
    shadeSide: 'M126 22Q140 60 136 110Q134 150 140 200H210V0H126Z',
    num: [100, 132, 56, 84], small: [100, 135, 84, 112],
  },
  tank: {
    body: 'M80 16L60 18Q60 58 42 90V178Q42 186 50 186H150Q158 186 158 178V90Q140 58 140 18L120 16Q100 58 80 16Z',
    hole: 'M80 16Q100 8 120 16Q100 58 80 16Z', collar: 'M79 15Q100 62 121 15', collarV: 'M79 15L100 60L121 15',
    arms: ['M60 17Q60 58 42 90', 'M140 17Q140 58 158 90'],
    shadeSide: 'M122 40Q128 110 124 200H210V0H122Z',
    num: [100, 130, 52, 74], small: [100, 134, 78, 104],
  },
}
function sticker(kit, n, tank, u) {
  const S = tank ? STK.tank : STK.tee
  const round = tank && kit.neck === 'round'
  const pale = lum(kit.body) > 0.6, dark = lum(kit.body) < 0.03
  const out = [`<defs><clipPath id="${u}b"><path d="${S.body}"/></clipPath></defs>`]
  // the die-cut: a hard shadow, a hairline round the cut so it holds on a white card, the white border
  out.push(
    // (owner 12-01: no white die-cut border, and less cheap: a soft drop shadow, a fine dark edge, a gentle light
    // falling from the shoulders)
    `<path d="${S.body}" fill="#000" opacity=".28" transform="translate(2 5)"/>`,
    `<path d="${S.body}" fill="${kit.body}" stroke="${mix(kit.body, '#000000', 0.55)}" stroke-width="3" stroke-linejoin="round"/>`,
    `<defs><linearGradient id="${u}lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${dark ? 0.14 : 0.2}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>`,
    `<g clip-path="url(#${u}b)">`,
  )
  if (!tank) S.sleeves.forEach((sl, i) => out.push(`<clipPath id="${u}c${i}"><path d="${sl}"/></clipPath><g clip-path="url(#${u}c${i})">${sleeveBands(kit, S.cuffs[i], 1.1, 6)}</g>`))
  out.push(number(kit, n, S.num, u, { small: S.small, lwL: 4.4, lwS: 5.4 }))
  // (a white kit keeps a printed keyline, so it doesn't melt into its own border)
  if (pale) out.push(`<path d="${S.body}" fill="none" stroke="${shade(kit.body, 0.72)}" stroke-width="5"/>`)
  out.push(`<path d="${S.body}" fill="url(#${u}lg)"/>`)
  // one flat shade down the far side, the printed kind (no blend)
  out.push(`<path d="${S.shadeSide}" fill="#000" opacity="${dark ? 0.32 : pale ? 0.07 : 0.14}"/>`)
  if (tank) S.arms.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="9"/>`))
  out.push('</g>')
  out.push(`<path d="${round ? STK.tank.hole : S.hole}" fill="${dark ? '#000' : shade(kit.body, 0.4)}"/>`,
    `<path d="${tank ? (round ? S.collar : S.collarV) : S.collar}" fill="none" stroke="${kit.collar}" stroke-width="${tank ? 8 : 9}" stroke-linejoin="round" stroke-linecap="round"/>`)
  return `<g transform="rotate(-5 100 104) translate(100 104) scale(.92) translate(-100 -104)">${out.join('')}</g>`
}

// ── 2 · PRO CUT ─────────────────────────────────────────────────────────────────────────────────────────────────
const PRO = {
  tee: {
    body: 'M76 18L46 25Q28 30 20 46L6 86L38 98L48 80L49 186Q100 193 151 186L152 80L162 98L194 86L180 46Q172 30 154 25L124 18L100 48Z',
    sleeves: ['M46 25Q28 30 20 46L6 86L38 98L48 80Q50 52 58 23Z', 'M154 25Q172 30 180 46L194 86L162 98L152 80Q150 52 142 23Z'],
    seams: ['M58 23Q50 52 48 80', 'M142 23Q150 52 152 80'],
    cuffs: [[[6, 86], [38, 98]], [[162, 98], [194, 86]]],
    yoke: 'M0 0H200V64H160Q150 60 146 66Q100 80 54 66Q50 60 40 64H0Z',
    yokeSeam: 'M48 64Q52 62 54 66Q100 80 146 66Q148 62 152 64',
    hole: 'M76 18Q100 8 124 18L100 48Z', collar: 'M74 16L100 50L126 16', back: 'M78 17Q100 9 122 17',
    cel: 'M136 84Q146 130 140 200H210V84Z', lit: 'M54 84Q60 130 57 190H44V84Z',
    num: [100, 128, 52, 82], small: [100, 133, 80, 112],
  },
  tank: {
    body: 'M80 14L60 16Q60 54 38 90L40 188Q100 195 160 188L162 90Q140 54 140 16L120 14L100 54Z',
    bodyRound: 'M80 14L60 16Q60 54 38 90L40 188Q100 195 160 188L162 90Q140 54 140 16L120 14Q100 50 80 14Z',
    panels: ['M38 90Q46 94 53 99L54 192L40 188Z', 'M162 90Q154 94 147 99L146 192L160 188Z'],
    piping: ['M53 99L54 192', 'M147 99L146 192'],
    arms: ['M60 15Q60 54 38 90', 'M140 15Q140 54 162 90'],
    hole: 'M80 14Q100 6 120 14L100 54Z', holeRound: 'M80 14Q100 6 120 14Q100 50 80 14Z',
    collar: 'M79 12L100 56L121 12', collarRound: 'M79 12Q100 52 121 12', back: 'M82 13Q100 7 118 13',
    cel: 'M128 96Q136 140 132 200H210V96Z', lit: 'M62 100Q68 140 64 192H54V100Z',
    num: [100, 128, 48, 70], small: [100, 132, 76, 90],
  },
}
function pro(kit, n, tank, u) {
  const S = tank ? PRO.tank : PRO.tee
  const round = tank && kit.neck === 'round'
  const bodyD = round ? S.bodyRound : S.body
  const pale = lum(kit.body) > 0.6, dark = lum(kit.body) < 0.03
  const line = ink(kit.body)
  const out = [`<defs><clipPath id="${u}b"><path d="${bodyD}"/></clipPath></defs>`,
    // the ink line, outside the cloth
    `<path d="${bodyD}" fill="${line}" stroke="${line}" stroke-width="9" stroke-linejoin="round"/>`,
    `<path d="${bodyD}" fill="${kit.body}"/>`, `<g clip-path="url(#${u}b)">`]
  if (!tank) {
    out.push(`<path d="${S.yoke}" fill="${deeper(kit.body)}"/>`)
    S.sleeves.forEach((sl, i) => out.push(`<clipPath id="${u}c${i}"><path d="${sl}"/></clipPath><g clip-path="url(#${u}c${i})"><path d="${sl}" fill="${deeper(kit.body)}"/>` +
      // the cuff: a band of the body colour turned over, then the team's stripes above it
      `${sleeveBands({ sleeve: ['stripes', kit.body] }, S.cuffs[i], 1, -3)}${sleeveBands(kit, S.cuffs[i], 1, 7)}</g>`))
  } else {
    S.panels.forEach(d => out.push(`<path d="${d}" fill="${deeper(kit.body, 0.72)}"/>`))
    S.piping.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="3.2"/>`))
  }
  out.push(number(kit, n, S.num, u, { small: S.small, shadow: 0, bevel: false }))
  // the cel shade: the far side in shadow, a lit edge on the near side, hard edges
  out.push(`<path d="${S.cel}" fill="#000" opacity="${dark ? 0.35 : pale ? 0.08 : 0.15}"/>`,
    `<path d="${S.lit}" fill="#fff" opacity="${dark ? 0.06 : pale ? 0 : 0.1}"/>`)
  if (!tank) {
    out.push(`<g class="${u}L">`)
    S.seams.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${line}" stroke-width="2.4" opacity=".7"/>`))
    out.push(`<path d="${S.yokeSeam}" fill="none" stroke="${line}" stroke-width="2.2" opacity=".55"/></g>`)
    S.cuffs.forEach(([[ax, ay], [bx, by]]) => out.push(`<path d="M${ax} ${ay}L${bx} ${by}" stroke="${line}" stroke-width="3"/>`))
  } else S.arms.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${line}" stroke-width="12"/><path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="7"/>`))
  out.push('</g>')
  // the neck: inside of the back, then the collar band with its ink line and the shadow it throws on the chest
  const col = round ? S.collarRound : S.collar
  out.push(`<path d="${round ? S.holeRound : S.hole}" fill="${dark ? '#000' : shade(kit.body, 0.32)}"/>`,
    round ? '' : `<path d="${S.back}" fill="none" stroke="${deeper(kit.collar, 0.6)}" stroke-width="4"/>`,
    `<g clip-path="url(#${u}b)"><path d="${col}" fill="none" stroke="#000" stroke-width="10" opacity=".22" transform="translate(0 5)"/></g>`,
    `<path d="${col}" fill="none" stroke="${line}" stroke-width="12" stroke-linejoin="miter"/>`,
    `<path d="${col}" fill="none" stroke="${kit.collar}" stroke-width="7" stroke-linejoin="miter"/>`)
  out.push(`<path d="${bodyD}" fill="none" stroke="${line}" stroke-width="4.5" stroke-linejoin="round"/>`)
  return out.join('')
}

// ── 3 · FOLDED ──────────────────────────────────────────────────────────────────────────────────────────────────
const FLD = {
  tee: {
    body: 'M38 44L72 28Q100 40 128 28L162 44V180Q162 188 154 188H46Q38 188 38 180Z',
    // the sleeves folded back under, a corner of each showing past the shoulder
    sleeves: ['M38 44L56 36L40 86L24 80Z', 'M162 44L144 36L160 86L176 80Z'],
    cuffs: [[[24, 80], [40, 86]], [[176, 80], [160, 86]]],
    hole: 'M72 28Q100 18 128 28Q100 58 72 28Z', collar: 'M71 27L100 58L129 27', back: 'M74 27Q100 18 126 27',
    num: [100, 110, 54, 86], small: [100, 114, 80, 112],
  },
  tank: {
    body: 'M60 30L82 24Q100 58 118 24L140 30Q142 60 162 72V180Q162 188 154 188H46Q38 188 38 180V72Q58 60 60 30Z',
    arms: ['M60 30Q58 60 38 72', 'M140 30Q142 60 162 72'],
    hole: 'M82 24Q100 16 118 24Q100 58 82 24Z', collar: 'M81 23L100 62L119 23', collarRound: 'M81 23Q100 60 119 23', back: 'M84 23Q100 16 116 23',
    num: [100, 116, 50, 78], small: [100, 120, 76, 104],
  },
}
function folded(kit, n, tank, u) {
  const S = tank ? FLD.tank : FLD.tee
  const round = tank && kit.neck === 'round'
  const pale = lum(kit.body) > 0.6, dark = lum(kit.body) < 0.03
  const edge = ink(kit.body)
  const crease = dark ? '#000' : shade(kit.body, 0.6)
  const out = [`<defs><clipPath id="${u}b"><path d="${S.body}"/></clipPath>` +
    // the mesh: a flat diamond knit, a shade off the cloth
    `<pattern id="${u}m" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.5 0.8L6.2 3.5L3.5 6.2L0.8 3.5Z" fill="${dark ? '#fff' : '#000'}" opacity="${dark ? 0.07 : pale ? 0.05 : 0.09}"/></pattern></defs>`,
    // it sits on the shelf: a flat shadow under the stack, the folded layer under it
    `<path d="M44 194H160Q168 194 168 186V60L162 52V182Q162 190 154 190H44Z" fill="#000" opacity=".18"/>`,
    `<path d="${S.body}" fill="${edge}" stroke="${edge}" stroke-width="6" stroke-linejoin="round"/>`]
  if (!tank) S.sleeves.forEach((sl, i) => out.push(`<path d="${sl}" fill="${edge}" stroke="${edge}" stroke-width="6" stroke-linejoin="round"/>` +
    `<clipPath id="${u}c${i}"><path d="${sl}"/></clipPath><path d="${sl}" fill="${deeper(kit.body, 0.82)}"/><g clip-path="url(#${u}c${i})">${sleeveBands(kit, S.cuffs[i], 0.9, 4)}</g>`))
  out.push(`<path d="${S.body}" fill="${kit.body}"/>`, `<g clip-path="url(#${u}b)">`,
    `<rect class="${u}L" width="200" height="200" fill="url(#${u}m)"/>`,
    // the sides turned back: a strip down each edge, its crease
    `<path d="M38 0H50V200H38Z" fill="#000" opacity="${dark ? 0.3 : 0.1}"/><path d="M150 0H162V200H150Z" fill="#000" opacity="${dark ? 0.4 : 0.16}"/>`,
    `<path d="M50 ${tank ? 76 : 46}V200M150 ${tank ? 76 : 46}V200" stroke="${crease}" stroke-width="1.6" opacity=".7"/>`)
  out.push(number(kit, n, S.num, u, { small: S.small, shadow: 0.2 }))
  // the hem turned up: a band with a crease along its top and its stitch line
  out.push(`<path d="M0 162H200V200H0Z" fill="#000" opacity="${dark ? 0.3 : 0.12}"/>`,
    `<path d="M0 162H200" stroke="${crease}" stroke-width="2"/><path d="M0 164.5H200" stroke="#fff" stroke-width="1" opacity="${pale ? 0.6 : 0.16}"/>`,
    `<path class="${u}L" d="M0 180H200" stroke="${dark ? '#fff' : '#000'}" stroke-width="1" stroke-dasharray="3 2.4" opacity=".22"/>`)
  if (tank) S.arms.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="9"/>`))
  out.push('</g>')
  // the ribbed collar: the trim, a body-colour rib, the trim again (one band small)
  const col = tank ? (round ? S.collarRound : S.collar) : S.collar
  const rib = dist(kit.collar, kit.body) > 60 ? kit.body : (lum(kit.collar) > 0.5 ? '#111111' : '#ffffff')
  out.push(`<path d="${round ? 'M82 24Q100 16 118 24Q100 58 82 24Z' : S.hole}" fill="${dark ? '#000' : shade(kit.body, 0.34)}"/>`,
    round ? '' : `<path d="${S.back}" fill="none" stroke="${deeper(kit.collar, 0.62)}" stroke-width="4"/>`,
    `<path d="${col}" fill="none" stroke="${edge}" stroke-width="13" stroke-linejoin="miter"/>`,
    `<path d="${col}" fill="none" stroke="${kit.collar}" stroke-width="9.5" stroke-linejoin="miter"/>`,
    `<path class="${u}L" d="${col}" fill="none" stroke="${rib}" stroke-width="3" stroke-linejoin="miter"/>`,
    `<path d="${S.body}" fill="none" stroke="${edge}" stroke-width="3" stroke-linejoin="round"/>`)
  return `<g transform="translate(100 106) scale(1.06) translate(-100 -106)">${out.join('')}</g>`
}

// ── 1b · DIE-CUT, refined (owner 11-29: "die cut has some potential if you improve it a little") ──────────────────
// The current icon's own silhouette (lib/jerseyArt.js: the padded tee, the slim tank), flat, inside a white die-cut
// border. The border is set per size: drawn at 60px or under (the slot card) it is thicker in the drawing so it
// still reads as a clean 2-3px rim, and the fine detail goes; large, it is a thinner, sticker-like rim. A grey cut
// edge and a hard grey offset shadow hold the white border on a white card.
//   clean  straight, a thin rim, a soft grey edge and a short drop shadow, one flat shade on the far side panel
//   bold   a heavier rim with the vinyl's thickness showing under it, an ink keyline round the cloth, the whole far
//          side in one flat shade, a hard drop under the number, set at a slight, constant tilt
const DC = {
  tee: {
    body: 'M79 21C70 23 56 27 43 33C30 39 22 49 16 63L9 95C19 101 30 104 41 105L49 89C50 121 50 160 50 187C80 193 120 193 150 187C150 160 150 121 151 89L159 105C170 104 181 101 191 95L184 63C178 49 170 39 157 33C144 27 130 23 121 21L100 49Z',
    sleeves: ['M43 33C30 39 22 49 16 63L9 95C19 101 30 104 41 105L49 89C49 67 52 48 59 29Z', 'M157 33C170 39 178 49 184 63L191 95C181 101 170 104 159 105L151 89C151 67 148 48 141 29Z'],
    seams: ['M59 29C52 48 49 67 49 89', 'M141 29C148 48 151 67 151 89'],
    cuffs: [[[9, 95], [41, 105]], [[159, 105], [191, 95]]],
    // the far side: the side panel only (clean), or the sleeve and the side from the seam out (bold)
    farPanel: 'M151 89C150 121 150 160 150 187L137 189C137 160 138 124 141 93Z',
    farSide: 'M141 29C148 48 151 67 151 89L141 93C138 124 137 160 137 192H210V0H141Z',
    nearPanel: 'M49 89C50 121 50 160 50 187L63 189C63 160 62 124 59 93Z',
    nearSide: 'M59 29C52 48 49 67 49 89L59 93C62 124 63 160 63 192H-10V0H59Z',
    panelSeams: ['M59 93C62 124 63 160 63 189', 'M141 93C138 124 137 160 137 189'],
    // the outline the die-cut follows: the cloth with the neck's back closing the top, so the rim runs round it
    sil: 'M79 21C70 23 56 27 43 33C30 39 22 49 16 63L9 95C19 101 30 104 41 105L49 89C50 121 50 160 50 187C80 193 120 193 150 187C150 160 150 121 151 89L159 105C170 104 181 101 191 95L184 63C178 49 170 39 157 33C144 27 130 23 121 21Q100 11 79 21Z',
    back: 'M79 21Q100 11 121 21L100 49Z', collar: 'M78 20L100 50L122 20', backCollar: 'M80 20Q100 12 120 20',
    box: [9, 14, 191, 192], collarW: [6, 8],
    num: [100, 122, 50, 84], small: [100, 126, 66, 100],
  },
  tank: {
    body: 'M82 14L64 15C63 52 56 86 42 98L46 186Q100 194 154 186L158 98C144 86 137 52 136 15L118 14L100 52Z',
    bodyRound: 'M82 14L64 15C63 52 56 86 42 98L46 186Q100 194 154 186L158 98C144 86 137 52 136 15L118 14Q100 46 82 14Z',
    farPanel: 'M158 98C153 100 148 102 144 105L142 188L154 186Z',
    farSide: 'M136 14C137 52 144 86 158 98L150 101L144 105L142 194H210V0H136Z',
    nearPanel: 'M42 98C47 100 52 102 56 105L58 188L46 186Z',
    nearSide: 'M64 14C63 52 56 86 42 98L50 101L56 105L58 194H-10V0H64Z',
    panelSeams: ['M56 105L58 188', 'M144 105L142 188'],
    sil: 'M82 14L64 15C63 52 56 86 42 98L46 186Q100 194 154 186L158 98C144 86 137 52 136 15L118 14Q100 6 82 14Z',
    back: 'M82 14Q100 6 118 14L100 52Z', backRound: 'M82 14Q100 6 118 14Q100 46 82 14Z',
    collar: 'M81 13L100 53L119 13', collarRound: 'M81 13Q100 48 119 13', backCollar: 'M83 13Q100 7 117 13',
    arms: ['M64 14C63 52 56 86 42 98', 'M136 14C137 52 144 86 158 98'],
    box: [42, 9, 158, 192], collarW: [5.5, 7.5],
    num: [100, 120, 46, 74], small: [100, 124, 62, 92],
  },
}
// per variant, the large drawing and the small one: border (each side), cut edge, the lip (vinyl thickness) and
// the shadow's drop, all in drawing units (200 to the picture)
const DCV = {
  clean: { L: { b: 6, edge: 1.3, lip: 0, sh: [0, 5], shO: 0.16 }, S: { b: 10, edge: 2.4, lip: 0, sh: [0, 6], shO: 0.2 }, tilt: 0, ink: false, far: 'panel' },
  bold: { L: { b: 8.5, edge: 1.2, lip: 4, sh: [3, 9], shO: 0.2 }, S: { b: 11.5, edge: 2, lip: 4.5, sh: [2, 9], shO: 0.22 }, tilt: -3, ink: true, far: 'side' },
}
// the tank drawn small is cut stockier (widened out from the middle), so at 40px it fills the slot the way the tee
// does instead of standing in it as a sliver; the paths are widened, not the drawing, so the strokes stay even
const widen = (d, f) => d.replace(/([MLCQHVZ])([^MLCQHVZ]*)/g, (m, c, a) => {
  const v = a.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
  if (c === 'H') return 'H' + f1(100 + (v[0] - 100) * f)
  if (c === 'V' || c === 'Z') return m
  return c + v.map((x, i) => f1(i % 2 ? x : 100 + (x - 100) * f)).join(' ')
})
const WIDE = 1.3
DC.tankS = Object.fromEntries(Object.entries(DC.tank).map(([k, v]) => [k,
  typeof v === 'string' ? widen(v, WIDE) : Array.isArray(v) && typeof v[0] === 'string' ? v.map(d => widen(d, WIDE)) : v]))
DC.tankS.box = [100 - 58 * WIDE, 9, 100 + 58 * WIDE, 192]
DC.tankS.small = [100, 126, 70, 112]
DC.tee.small = [100, 127, 70, 108]
// (only: 'L' or 'S' draws that one size alone, no size switch)
function dieCut(kit, n, tank, u, V, only = '') {
  const round = tank && kit.neck === 'round'
  const pale = lum(kit.body) > 0.6, dark = lum(kit.body) < 0.03
  const o = numberOpts(kit)
  const keyline = V.ink ? ink(kit.body) : pale ? shade(kit.body, 0.7) : shade(kit.body, 0.78)
  const draw = (Z, small) => {
    const S = tank ? (small ? DC.tankS : DC.tank) : DC.tee, bodyD = round ? S.bodyRound : S.body
    const id = u + (small ? 's' : 'l')
    const { b, edge, lip, sh, shO } = Z
    const [x0, y0, x1, y1] = S.box
    // fit the sticker (border, lip and shadow) in the picture, centred
    const drop = Math.max(lip, sh[1])
    const w = x1 - x0 + 2 * b + Math.abs(sh[0]), h = y1 - y0 + 2 * b + drop
    const k = Math.min(198 / w, 198 / h)
    const tx = 100 - k * ((x0 + x1) / 2 + sh[0] / 2), ty = 100 - k * ((y0 + y1) / 2 + drop / 2)
    const cut = (sw, fill, extra = '') => `<path d="${S.sil}" fill="${fill}" stroke="${fill}" stroke-width="${f1(sw)}" stroke-linejoin="round"${extra}/>`
    const out = [`<defs><clipPath id="${id}b"><path d="${bodyD}"/></clipPath>` + (tank ? '' : S.sleeves.map((sl, i) => `<clipPath id="${id}c${i}"><path d="${sl}"/></clipPath>`).join('')) + '</defs>', `<g transform="translate(${f1(tx)} ${f1(ty)}) scale(${k.toFixed(4)})">`]
    // the die-cut: its hard shadow, the vinyl's thickness under the rim (bold), the grey cut edge, the white rim
    // (owner 12-01: no white die-cut rim, less cheap: a soft shadow under the cloth, a fine dark edge, a gentle light
    // from the shoulders down)
    out.push(`<path d="${bodyD}" fill="#000" opacity=".3" transform="translate(2 5)"/>`)
    out.push(`<defs><linearGradient id="${id}lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${lum(kit.body) < 0.03 ? 0.16 : 0.14}"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`)
    out.push(`<path d="${bodyD}" fill="${kit.body}" stroke="${mix(kit.body, '#000000', 0.55)}" stroke-width="3" stroke-linejoin="round"/>`, `<g clip-path="url(#${id}b)">`, `<path d="${bodyD}" fill="url(#${id}lg)"/>`)
    if (!tank) S.sleeves.forEach((sl, i) => out.push(`<g clip-path="url(#${id}c${i})">${sleeveBands(kit, S.cuffs[i], small ? 1.25 : 1.05, small ? 5 : 5.5)}</g>`))
    // the far side in one flat shade (a black kit is lit on the near side instead, so the shade still shows)
    const side = V.far === 'side'
    if (dark) out.push(`<path d="${side ? S.nearSide : S.nearPanel}" fill="#fff" opacity=".08"/>`)
    else out.push(`<path d="${side ? S.farSide : S.farPanel}" fill="#000" opacity="${pale ? 0.06 : side ? 0.13 : 0.12}"/>`)
    // the side piping and seams, large only
    if (!small) {
      if (tank) S.panelSeams.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="2.4"/>`))
      else S.seams.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${keyline}" stroke-width="${V.ink ? 2 : 1.4}" opacity="${V.ink ? 0.45 : 0.35}"/>`))
      // (owner 12-02: more detailed, polished, realistic: not a preschool drawing) the cloth's soft folds, the sleeves'
      // stitched seams, a lit panel down the chest, the shade under the arms
      out.push(`<defs><linearGradient id="${id}fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity="${dark ? 0.06 : 0.1}"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>`,
        `<path d="${bodyD}" fill="url(#${id}fold)"/>`,
        ...(tank ? [] : S.seams.map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width=".8" stroke-dasharray="2 2" opacity="${dark ? 0.22 : 0.3}" transform="translate(1.2 0)"/>`)))
    }
    // the number: the sewn twill, flat (bold: a hard drop under it)
    // the city over the number (lib/jerseyArt.js chestOn), large only; the number steps down a little under it
    const cutK = tank ? 'tank' : 'tee', wl = !small && kit.place ? CHEST[cutK][5] : 0
    // (owner 12-02: the city straight across in clean condensed caps, not the curved cartoon lettering)
    if (wl) { const [ccx, ccy, ch, cmw] = CHEST[cutK]; out.push(word('varsity', String(kit.place).toUpperCase().replace(/[^A-Z& ]/g, ''), ccx, ccy + 3, ch * 1.3, cmw * 1.02, { fill: o.fill, line: o.line, lw: 4, bold: 2, track: 4, id: u + 'cw' }))   /* (bigger, blockier: owner 12-02) */ }
    if (n) {
      const [cx, cy0, nh0, nw0] = small ? S.small : S.num, cy = cy0 + wl, nh = (wl ? nh0 * 0.94 : nh0) * (small ? 1 : 1.08), nw = nw0 * (small ? 1 : 1.06)   // (numbers a touch bigger, owner 12-02)
      out.push(word('num', n, cx, cy, nh, nw, { ...o, bold: small ? 2.8 : 2.2, lw: small ? 5.4 : 3.8, lw2: small ? 3.4 : 2.6, track: 4, shadow: small ? (V.ink ? 0.22 : 0) : 0.2, id: u + (small ? 'ns' : 'nl') }))
    }
    if (tank) S.arms.forEach(d => out.push(`<path d="${d}" fill="none" stroke="${kit.collar}" stroke-width="${small ? 8 : 5.5}"/>`))
    out.push('</g>')
    // the neck: the inside of the back, the back band, the collar
    const cw = S.collarW[small ? 1 : 0], col = round ? S.collarRound : S.collar
    out.push(`<path d="${round ? S.backRound : S.back}" fill="${dark ? '#000000' : pale ? shade(kit.collar, 0.6) : shade(kit.body, 0.36)}"/>`,
      small ? '' : `<path d="${S.backCollar}" fill="none" stroke="${shade(kit.collar, 0.66)}" stroke-width="3.2" stroke-linecap="round"/>`,
      V.ink ? `<path d="${col}" fill="none" stroke="${keyline}" stroke-width="${f1(cw + 3)}" stroke-linejoin="round"/>` : '',
      `<path d="${col}" fill="none" stroke="${kit.collar}" stroke-width="${cw}" stroke-linejoin="round"/>`)
    // the print's keyline where the cloth meets the rim (a white kit always gets one, so it holds off its own border)
    const kw = V.ink ? (small ? 5 : 3.4) : pale ? (small ? 4.5 : 2.6) : small ? 0 : 1.6
    if (kw) out.push(`<path d="${S.sil}" fill="none" stroke="${keyline}" stroke-width="${kw}" stroke-linejoin="round"${V.ink || pale ? '' : ' opacity=".7"'}/>`)
    out.push('</g>')
    return out.join('')
  }
  const body = only ? draw(V[only], only === 'S') : `<g class="${u}L">${draw(V.L, false)}</g><g class="${u}S">${draw(V.S, true)}</g>`
  return (V.tilt ? `<g transform="rotate(${V.tilt} 100 100)">${body}</g>` : body)
}
// The app's jersey (owner 11-29: "I like A"): die-cut A at one size in a 200 × 200 box, for lib/jerseyArt.js to set
// in its tiles and loose. kit from kitOf; small: the slot card's drawing (heavier rim, bigger number, no fine detail)
export const dieCutJersey = (kit, number, tank, u, small = false) => dieCut(kit, String(number ?? '').slice(0, 2), tank, u, DCV.clean, small ? 'S' : 'L')
// the same with both sizes, the small one drawn at 60px or under (the size switch rides in the picture)
export const dieCutBoth = (kit, number, tank, u) => sizeStyle(u) + dieCut(kit, String(number ?? '').slice(0, 2), tank, u, DCV.clean)

// ── Public ──────────────────────────────────────────────────────────────────────────────────────────────────────
const DRAW = { sticker, pro, folded, 'diecut-clean': (k, n, t, u) => dieCut(k, n, t, u, DCV.clean), 'diecut-bold': (k, n, t, u) => dieCut(k, n, t, u, DCV.bold) }
export const JERSEY_STYLES = [
  { id: 'sticker', label: 'DIE-CUT' },
  { id: 'pro', label: 'PRO CUT' },
  { id: 'folded', label: 'FOLDED' },
  { id: 'diecut-clean', label: 'DIE-CUT CLEAN' },
  { id: 'diecut-bold', label: 'DIE-CUT BOLD' },
]
let seq = 0
// A player's jersey in one of the styles: { style, league: 'nfl'|'nba'|…, team, colors: [c1, c2], number, size }
export function jerseyStyleSvg({ style = 'pro', league = 'nfl', team = '', colors, number = '', size = 200 } = {}) {
  const u = 's' + (++seq).toString(36)
  const tank = league === 'nba' || league === 'cbb'
  const kit = kitOf(league, team, colors)
  const n = String(number ?? '').slice(0, 2)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${sizeStyle(u)}${(DRAW[style] ?? pro)(kit, n, tank, u)}</svg>`
}
