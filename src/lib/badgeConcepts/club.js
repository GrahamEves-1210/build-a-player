// CLUB CREST: a soccer club's or a national team's badge (owner 12-02), its own system beside football's heritage
// patch. A flat, layered crest the way a European club's badge is built: a silhouette keyline, a rim in the club's
// second colour, the town on a chief across the top, the club's colour as the field, and an inner shield of the same
// shape carrying the shirt's own pattern (stripes, hoops, halves, a sash), belted across by a bar with the club's
// three letters. Original shapes and layouts only: no club's crest, emblem, animal, tower, ball or wordmark.
//
// The shield follows the club's country (a consistent rule a fan can feel): England the heater, Spain the round-based
// Iberian shield, Italy the concave-topped shield, Germany the arched top, France the square ecu with a cusped foot;
// clubs elsewhere take one of the five by their letters. A plain-shirted club's inner shield takes a chevron or a
// pale in its second colour, picked the same way. National teams share the system on their own federation shield: an
// arched crown, a gold rim, the nation's name on the chief and a gold star over it for every World Cup won.
//
// Three drawings in one picture (a media query inside the SVG picks): over 120px everything; 41-120px no town, no
// inner shield, the pattern straight in the field; 40px or under the shield, its rim and the letters, big.
import { badgeLook } from '../teamBadge.js'
import { lum, dist, shade, readOn } from '../artColor.js'
import { word } from '../artType.js'
import INDEX from '../../data/jersey-index.json'

const f2 = n => (Math.round(n * 100) / 100).toString()
const INK = '#0b0d10'
const GOLD = '#c9a356'
let seq = 0

// ── the shields (100 x 100, the outer edge; the rim and lines are drawn inward from it through a clip) ───────────────
const SHIELD = {
  // England: the heater, flat top, a long curved point
  heater: 'M12 7H88V47C88 70 72 84 50 95C28 84 12 70 12 47Z',
  // Spain: the Iberian shield, flat top, a round foot
  iberian: 'M13 7H87V54C87 77 70 94 50 94C30 94 13 77 13 54Z',
  // Italy: a concave top between two horns, straight sides, an ogee point
  italian: 'M11 5Q50 13 89 5V54C89 74 66 82 50 95C34 82 11 74 11 54Z',
  // Germany: an arched top on shoulders, the sides drawn in to a point
  german: 'M12 20Q12 5 50 5Q88 5 88 20V50C88 71 70 85 50 95C30 85 12 71 12 50Z',
  // France: the square ecu, chamfered shoulders, a cusped foot
  french: 'M19 7H81L88 14V68Q88 84 66 86Q55 87 50 95Q45 87 34 86Q12 84 12 68V14Z',
  // national teams: the federation shield, an arched crown, a heater's point (set under its stars)
  nation: 'M13 22Q50 9 87 22V56C87 75 71 86 50 95C29 86 13 75 13 56Z',
}
// the chief's foot, the letters' bar, and the inner shield's top
const LAYOUT = {
  heater: { chief: 25, bar: [45, 65], top: 7 },
  iberian: { chief: 25, bar: [45, 65], top: 7 },
  italian: { chief: 27, bar: [46, 66], top: 7 },
  german: { chief: 25, bar: [45, 65], top: 5 },
  french: { chief: 25, bar: [45, 65], top: 7 },
  nation: { chief: 36, bar: [54, 73], top: 16 },
}
const COUNTRY = {
  heater: 'BOU ARS AVL BRE BHA CHE COV CRY EVE FUL HUL IPS LEE LIV MCI MUN NEW NFO SUN TOT',
  iberian: 'ALA ATH ATM BAR CEL DEP ELC RCD GET LEV MAL OSA RAC RAY BET RMA RSO SEV VAL VIL',
  italian: 'MIL ROM ATA BOL CAG COM FIO FRO GEN INT JUV LAZ LEC MNZ NAP PRM SAS TOR UDI VEN',
  german: 'FCU B04 FCB BVB BMG SGE FCA KOE HSV M05 RBL SCF SCP SVE S04 TSG VFB SVW',
  french: 'AUX MON ANG BST HAC LMS RCL LIL LOR LYO OLM NIC PFC PSG REN STR TOU TRO',
}
const SHAPE_OF = {}
for (const [k, list] of Object.entries(COUNTRY)) for (const t of list.split(' ')) SHAPE_OF[t] = k
const hash = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const shapeFor = (t, nat) => (nat ? 'nation' : SHAPE_OF[t] ?? ['heater', 'iberian', 'italian', 'german', 'french'][hash(t) % 5])

// World Cups won, a gold star each over a nation's crest
const CUPS = { BRA: 5, GER: 4, ITA: 4, ARG: 3, FRA: 2, URU: 2, ENG: 1, ESP: 1 }

// ── words ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const town = p => String(p ?? '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/ø/gi, 'O').replace(/ł/gi, 'L').replace(/ı/g, 'I')
  .normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/ AND /g, ' & ').replace(/[-/]/g, ' ')
  .replace(/[^A-Z0-9& ]/g, '').replace(/\s+/g, ' ').trim()

// a five-point star centred on (cx, cy), outer radius r
function star(cx, cy, r) {
  const p = []
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.42 : r, a = (-90 + i * 36) * Math.PI / 180
    p.push(`${f2(cx + rr * Math.cos(a))} ${f2(cy + rr * Math.sin(a))}`)
  }
  return `M${p.join('L')}Z`
}

// ── the colours ──────────────────────────────────────────────────────────────────────────────────────────────────────
function palette(league, t, colors) {
  const L = badgeLook(league, t, colors)
  const F = L.f
  let A = L.r
  if (dist(A, F) < 60) A = lum(F) > 0.45 ? INK : '#ffffff'
  const nat = league === 'nat'
  const rim = nat ? GOLD : A
  const chiefInk = readOn(A, [F, L.i, '#ffffff', INK], 3)
  const ink = readOn(F, [L.i, A, '#ffffff', INK], 3)
  return { F, A, rim, chiefInk, ink, k: L.k, nat }
}

// the shirt's pattern in a box (x, y, w, h): its stripes and hoops sized to the box, so an inner shield keeps
// shirt-width stripes. A plain shirt: a chevron or a pale in the second colour.
function pattern(P, t, [x, y, w, h], plainMotif = true) {
  const out = [], k = P.k, X = x + w, Y = y + h, cx = x + w / 2
  if (!k) {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.F}"/>`)
    if (!plainMotif) return out.join('')
    // every motif shows both above and below the letters' bar
    const motif = P.nat ? 'pale' : ['pale', 'chevron', 'twin', 'bend'][hash(t) % 4]
    const edged = d => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="miter"/><path d="${d}" fill="${P.A}"/>`
    if (motif === 'pale') { const pw = w * 0.28; out.push(edged(`M${f2(cx - pw / 2)} ${y - 2}h${f2(pw)}V${Y + 2}h${f2(-pw)}Z`)) }
    if (motif === 'twin') { const pw = w * 0.1, g = w * 0.09; out.push(edged(`M${f2(cx - g - pw)} ${y - 2}h${f2(pw)}V${Y + 2}h${f2(-pw)}Z`) + edged(`M${f2(cx + g)} ${y - 2}h${f2(pw)}V${Y + 2}h${f2(-pw)}Z`)) }
    if (motif === 'bend') { const s = w * 0.15; out.push(edged(`M${f2(X + s)} ${y - 2}L${f2(X - s)} ${y - 2}L${f2(x - s)} ${Y + 2}H${f2(x + s)}Z`)) }
    if (motif === 'chevron') {
      // a chevron reversed: its point under the top edge, its arms running out under the bar to the flanks
      const a0 = y + h * 0.06, d = h * 0.17, dr = h * 0.62
      out.push(edged(`M${f2(x - 2)} ${f2(a0 + dr)}L${f2(cx)} ${f2(a0)}L${f2(X + 2)} ${f2(a0 + dr)}V${f2(a0 + dr + d)}L${f2(cx)} ${f2(a0 + d)}L${f2(x - 2)} ${f2(a0 + dr + d)}Z`))
    }
    return out.join('')
  }
  const [p, a, b] = k
  const bg = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${a}"/>`
  if (p === 'stripes') { out.push(bg); const sw = w / 7; for (let i = 1; i < 7; i += 2) out.push(`<rect x="${f2(x + i * sw)}" y="${y}" width="${f2(sw)}" height="${h}" fill="${b}"/>`) }
  if (p === 'hoops') { out.push(bg); const hh = h / 9; for (let i = 1; i < 9; i += 2) out.push(`<rect x="${x}" y="${f2(y + i * hh)}" width="${w}" height="${f2(hh)}" fill="${b}"/>`) }
  if (p === 'halves') out.push(`<rect x="${x}" y="${y}" width="${f2(w / 2)}" height="${h}" fill="${a}"/><rect x="${f2(cx)}" y="${y}" width="${f2(w / 2)}" height="${h}" fill="${b}"/>`)
  if (p === 'sash') { const s = w * 0.17; out.push(bg + `<path d="M${f2(x - s)} ${y}H${f2(x + s)}L${f2(X + s)} ${Y}H${f2(X - s)}Z" fill="${b}"/>`) }
  if (p === 'diag') out.push(`<path d="M${x} ${y}H${X}V${Y}Z" fill="${a}"/><path d="M${x} ${y}V${Y}H${X}Z" fill="${b}"/>`)
  if (p === 'band') { const a0 = y + h * 0.06, d = h * 0.17, dr = h * 0.62; out.push(bg + `<path d="M${f2(x - 2)} ${f2(a0 + dr)}L${cx} ${f2(a0)}L${f2(X + 2)} ${f2(a0 + dr)}V${f2(a0 + dr + d)}L${cx} ${f2(a0 + d)}L${f2(x - 2)} ${f2(a0 + dr + d)}Z" fill="${b}"/>`) }
  if (p === 'centre') { const cw = w * 0.34; out.push(bg + `<rect x="${f2(cx - cw / 2)}" y="${y}" width="${f2(cw)}" height="${h}" fill="#ffffff"/><rect x="${f2(cx - cw / 2 + w * 0.05)}" y="${y}" width="${f2(cw - w * 0.1)}" height="${h}" fill="${b}"/>`) }
  return out.join('')
}

// ── the crest ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function draw(team, { league = 'soc', size = 200, place, colors } = {}) {
  const t = String(team ?? '').toUpperCase().replace(/[^A-Z0-9&]/g, '').slice(0, 4)
  const lg = league === 'nat' ? 'nat' : 'soc'
  const row = INDEX.teams?.[lg]?.[t]
  const cols = colors?.[0] ? colors : row
  const P = palette(lg, t, cols)
  const name = town(place ?? cols?.[2] ?? row?.[2])
  const shape = shapeFor(t, P.nat)
  const S = SHIELD[shape], Lo = LAYOUT[shape]
  const u = 'cc' + (++seq).toString(36) + '_'
  const n = t.length
  const path = (attrs, tf = '') => `<path d="${S}"${tf ? ` transform="${tf}"` : ''} ${attrs}/>`
  const clip = `clip-path="url(#${u}k)"`
  const defs = `<clipPath id="${u}k"><path d="${S}"/></clipPath>`

  // the frame, drawn inward through the clip: the rim and a dark hairline inside it; the keyline outside
  const frame = rimW =>
    `<g ${clip}>` +
    path(`fill="none" stroke="${INK}" stroke-width="${f2(2 * (rimW + 1.1))}"`) +
    path(`fill="none" stroke="${P.rim}" stroke-width="${f2(2 * rimW)}"`) +
    '</g>' + path(`fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"`)

  // the bar carrying the letters, ruled in the rim's colour
  const barEl = (y0, y1) =>
    `<rect x="0" y="${f2(y0 - 2.5)}" width="100" height="${f2(y1 - y0 + 5)}" fill="${INK}"/>` +
    `<rect x="0" y="${f2(y0 - 1.7)}" width="100" height="${f2(y1 - y0 + 3.4)}" fill="${P.rim}"/>` +
    `<rect x="0" y="${f2(y0 - 0.6)}" width="100" height="${f2(y1 - y0 + 1.2)}" fill="${INK}"/>` +
    `<rect x="0" y="${y0}" width="100" height="${f2(y1 - y0)}" fill="${P.F}"/>`
  const letters = (cy, h, maxW, id, heavy) => word('mono', t, 50, cy, h, maxW, {
    fill: P.ink, track: heavy ? 3 : 5, stretch: 1.04, bold: heavy ? 1.6 : 0.6,
    line: lum(P.ink) > 0.5 ? INK : null, lw: heavy ? 5 : 3.2, id: u + id,
  })

  // a nation's World Cups: gold stars over the crown
  const cups = P.nat ? CUPS[t] ?? 0 : 0
  const crown = (r, gap, y) => {
    let s = ''
    for (let i = 0; i < cups; i++) {
      const x = 50 + (i - (cups - 1) / 2) * gap
      s += `<path d="${star(x, y, r)}" fill="${INK}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="${star(x, y, r)}" fill="${GOLD}"/>`
    }
    return s
  }

  // the light: a flat shade over the crest's right half (two tones, no gradient), under the letters
  const SHADE = '<rect x="50" y="0" width="50" height="100" fill="#000" opacity=".1"/>'

  // ── over 120px: everything
  const [b0, b1] = Lo.bar
  const si = 0.7
  const cyIn = Lo.chief + 4 + (50 - Lo.top) * si
  const tIn = `translate(50 ${f2(cyIn)}) scale(${si}) translate(-50 -50)`
  const inBox = [50 - 40 * si, cyIn - (50 - Lo.top) * si, 80 * si, 95 * si]
  // the inner shield: a dark hairline, a fine line in the rim's colour, the pattern inside
  const inner = `<path d="${S}" transform="${tIn}" fill="${INK}" stroke="${INK}" stroke-width="${f2(4 / si)}" stroke-linejoin="round"/>` +
    `<path d="${S}" transform="${tIn}" fill="none" stroke="${P.rim}" stroke-width="${f2(2 / si)}" stroke-linejoin="round"/>` +
    `<clipPath id="${u}i"><path d="${S}" transform="${tIn}"/></clipPath>` +
    `<g clip-path="url(#${u}i)">${pattern(P, t, inBox)}` +
    `<path d="${S}" transform="${tIn}" fill="none" stroke="${INK}" stroke-width="${f2(1.4 / si)}"/></g>`
  let big = path(`fill="${INK}" opacity=".55"`, 'translate(0 1.8)') +
    `<g ${clip}><rect width="100" height="100" fill="${P.F}"/>` +
    `<rect x="0" y="0" width="100" height="${Lo.chief}" fill="${P.A}"/>` +
    `<rect x="0" y="${Lo.chief}" width="100" height="1.4" fill="${INK}"/>` +
    inner + barEl(b0, b1) + SHADE +
    letters((b0 + b1) / 2, (b1 - b0) * (n >= 3 ? 0.74 : 0.8), 64, 'l') +
    '</g>'
  // the town on the chief; a short one set between two small lozenges
  if (name) {
    const cy = P.nat ? Lo.chief - 6.6 : Lo.chief - 8.4
    const long = name.length > 12
    big += word('mono', name, 50, cy, long ? 5 : 6, P.nat ? 52 : 56, { fill: P.chiefInk, track: long ? 6 : 12, id: u + 'n' })
    if (name.length <= 9) {
      const half = name.length * 2.55 + 5.5
      const lz = x => `M${f2(x)} ${f2(cy - 1.7)}L${f2(x + 1.7)} ${f2(cy)}L${f2(x)} ${f2(cy + 1.7)}L${f2(x - 1.7)} ${f2(cy)}Z`
      big += `<path d="${lz(50 - half)}${lz(50 + half)}" fill="${P.chiefInk}"/>`
    }
  }
  big = crown(4.6, 11, 8.6) + big + frame(3.6)

  // ── 41-120px: no town; the shirt's pattern in the whole field and a deep bar with the letters as big as they go
  const mb = [b0 - 12, b1 + 2]
  const mid = path(`fill="${INK}" opacity=".55"`, 'translate(0 1.6)') +
    `<g ${clip}>${pattern(P, t, [0, 0, 100, 100])}` +
    barEl(mb[0], mb[1]) + SHADE + letters((mb[0] + mb[1]) / 2, (mb[1] - mb[0]) * 0.8, 74, 'm', true) + '</g>' +
    frame(5) + crown(5.4, 12, 8.6)

  // ── 40px and under: the shield in the club's colour, the rim, the letters as big as they go
  const sm = `<g ${clip}><rect width="100" height="100" fill="${P.F}"/>` +
    word('mono', t, 50, P.nat ? 57 : 49, n >= 3 ? 38 : 46, 56, { fill: P.ink, track: 2, bold: 2.6, line: lum(P.ink) > 0.5 ? INK : null, lw: 4.4, id: u + 's' }) +
    '</g>' + frame(5.6)
  // (a nation's shield, set under its stars, moved up and enlarged when there are none or when it's drawn small)
  const lift = k => `<g transform="translate(50 50) scale(${k}) translate(-50 -58)">`
  const wrap = (svg, k) => (P.nat && (!cups || k) ? `${lift(k || 1.08)}${svg}</g>` : svg)

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>${defs}</defs>` +
    `<style>.m,.s{display:none}@media (max-width:120px){.l{display:none}.m{display:inline}}@media (max-width:40px){.m{display:none}.s{display:inline}}</style>` +
    `<g class="l">${wrap(big)}</g><g class="m">${wrap(mid)}</g><g class="s">${wrap(sm, 1.14)}</g></svg>`
}

export default draw
