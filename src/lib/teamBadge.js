// A team's badge in the app (owner 11-27: "AAA and instantly recognizable as that team"), drawn wherever the website
// shows a team's logo (lib/appArt.js). It is never the team's mark: an original crest shape per league, the team's
// real colours, the stripe order off its uniform's sleeves or its shirt's pattern, and its city or school
// abbreviation as a monogram. No mascot, no logo shape, no wordmark, no helmet decal, nothing traced.
//
//   NFL     a pro crest: chamfered top, a point at the foot, the sleeve stripes across it
//   NBA     a roundel: rim, pin line, the ball's seams pressed faintly into the field
//   college a letterman's felt patch: a stitched border, chenille letters on an arch, the school on a bowed banner
//   (a conference drawn as a badge keeps the varsity shield with a chevron, in graphite)
//   soccer  a club crest: the abbreviation on the field, the shirt's pattern (stripes, hoops, halves, a sash) below a rule
//
// Enamel and metal: a lit rim, a dark keyline that keeps a navy badge off a dark screen, a soft sheen across the top.
// Drawn 40px or under (a list row, a scoreboard) the sheen and the fine work drop out and the letters grow
// (a media query inside the SVG picks, so one picture serves every size).
import { letterMarkSvg } from './letterMark.js'
import { soccerMarkSvg } from './soccerLetterMark.js'
import { nbaLetterMarkSvg } from './letterMarkNba.js'
import { mlbLetterMarkSvg } from './letterMarkMlb.js'
import { collegeMarkSvg } from './collegeMark.js'
import { draw as drawPatch } from './badgeConcepts/patch.js'
import { NFL_LOOKS, NBA_LOOKS, SOC_KITS } from './teamLooks.js'
import { norm, lum, contrast, dist, shade, mix, readOn } from './artColor.js'
import { word } from './artType.js'
import GLYPHS from './artGlyphs.js'
import { flagArt } from './flagArt.js'

const f1 = n => (Math.round(n * 10) / 10).toString()

// ── The look: field, rim, letters, stripes ────────────────────────────────────────────────────────────────────────
export function badgeLook(league, team, colors) {
  if (league === 'nfl' && NFL_LOOKS[team]) return { ...NFL_LOOKS[team] }
  if (league === 'nba' && NBA_LOOKS[team]) return { ...NBA_LOOKS[team] }
  if (league === 'conf' || !colors?.[0]) return { f: '#2a3038', r: '#aeb6bf', i: '#e8ecef', l: '#14181d', b: ['#aeb6bf'] }
  const c1 = norm(colors[0]), c2 = norm(colors[1] ?? '#ffffff')
  // a white or pale first colour (a white home shirt) makes a weak field: the second colour takes the field and
  // the white goes to the rim and the letters
  let f = c1, s = c2
  if (lum(c1) > 0.7 && lum(c2) < 0.5) { f = c2; s = c1 }
  // a second colour too close to the first to show (red on red) gives way to white, or near-black on a pale field
  if (dist(f, s) < 70) s = lum(f) > 0.45 ? '#16181b' : '#ffffff'
  // letters: on a pale field, the second colour (or near-black) edged in white; on a dark one, the second colour
  // when it's a bright one that reads (maize on navy), else white, edged in the second colour
  const pale = lum(f) > 0.4
  let i, l
  if (pale) { i = contrast(s, f) >= 3 && lum(s) < 0.3 ? s : '#16181b'; l = '#ffffff' }
  else {
    i = s !== '#ffffff' && contrast(s, f) >= 3.2 && lum(s) > 0.25 ? s : '#ffffff'
    l = i === s ? shade(f, 0.4) : contrast(s, f) >= 1.5 ? s : shade(f, 0.45)
    if (dist(l, i) < 40) l = shade(f, 0.45)
  }
  const look = { f, r: s, i, l, b: [s, lum(s) > 0.75 ? shade(f, 0.55) : '#ffffff', s] }
  if (league === 'soc' && SOC_KITS[team]) look.k = SOC_KITS[team]
  return look
}

// ── Shapes (100 × 100, drawn on the rim's centre line: the rim is a stroke either side) ───────────────────────────
const SHAPE = {
  pro: 'M21 9H79L91 19V54C91 69 77 80 50 93C23 80 9 69 9 54V19Z',
  shield: 'M11 10H89V50C89 72 73 84 50 93C27 84 11 72 11 50Z',
  club: 'M11 13Q50 4 89 13V52C89 73 72 85 50 93C28 85 11 73 11 52Z',
}
const isRound = kind => kind === 'round'
const shapeEl = (kind, attrs) => (isRound(kind) ? `<circle cx="50" cy="50" r="41.5" ${attrs}/>` : `<path d="${SHAPE[kind]}" ${attrs}/>`)
const kindOf = league => (league === 'nfl' ? 'pro' : league === 'nba' ? 'round' : league === 'soc' ? 'club' : league === 'nat' ? 'flag' : league === 'cfb' || league === 'cbb' ? 'patch' : 'shield')

// the field's pattern, clipped to the field
function pattern(kind, look, u, rib = false) {
  const out = []
  if (kind === 'pro' && look.b?.length) {
    // the sleeve stripes, across the crest below the letters (below the place's ribbon, where it has one)
    const n = look.b.length, w = n >= 3 ? (rib ? 3.2 : 4.2) : (rib ? 4 : 5.2), gap = n >= 3 ? 0 : (rib ? 1.8 : 2.4)
    let y = (rib ? 83 : 69) - (n * w + (n - 1) * gap) / 2
    for (const c of look.b) { out.push(`<rect x="0" y="${f1(y)}" width="100" height="${f1(w)}" fill="${c}"/>`); y += w + gap }
  }
  if (kind === 'round') {
    // the team's own pattern, then the ball's seams pressed into the field over it, so every roundel keeps its
    // seams (owner 11-27: Portland's stripes had hidden them); on a black field the seams are a lighter grey, not
    // a darker black that can't show (Portland, Brooklyn, Miami, San Antonio)
    // (no pinstripes: a team's pinstripes are its uniform's trade dress, owner 12-01 "remove pinstripes from cha logo")
    if (look.k === 'diag') for (let x = -40; x < 110; x += 13) out.push(`<path d="M${x} 100L${x + 50} 0H${x + 54}L${x + 4} 100Z" fill="${look.r}" opacity=".5"/>`)
    out.push(`<g fill="none" stroke="${lum(look.f) < 0.03 ? mix(look.f, '#ffffff', 0.2) : shade(look.f, 0.62)}" stroke-width="1.6" opacity="${look.k ? 0.8 : 0.55}"><path d="M8 50H92M50 8V92"/><path d="M22 18C34 34 34 66 22 82M78 18C66 34 66 66 78 82"/></g>`)
  }
  if (kind === 'shield') {
    // a varsity chevron in the second colour, edged in the field's own shade
    const c = look.b?.[0] ?? look.r
    const edge = lum(look.f) < 0.05 ? mix(look.f, '#fff', 0.25) : shade(look.f, 0.6)
    out.push(`<path d="M0 57L50 75L100 57V68L50 86L0 68Z" fill="${edge}"/><path d="M0 59L50 77L100 59V66L50 84L0 66Z" fill="${c}"/>`)
  }
  if (kind === 'club' && look.k) {
    const [p, a, b] = look.k
    out.push(`<clipPath id="${u}lo"><rect x="0" y="58" width="100" height="50"/></clipPath><g clip-path="url(#${u}lo)">`)
    if (p === 'stripes') { out.push(`<rect width="100" height="100" fill="${a}"/>`); for (let x = 9; x < 100; x += 16) out.push(`<rect x="${x}" y="0" width="8" height="100" fill="${b}"/>`) }
    if (p === 'hoops') { out.push(`<rect width="100" height="100" fill="${a}"/>`); for (let y = 6; y < 100; y += 14) out.push(`<rect x="0" y="${y}" width="100" height="7" fill="${b}"/>`) }
    if (p === 'halves') out.push(`<rect width="50" height="100" fill="${a}"/><rect x="50" width="50" height="100" fill="${b}"/>`)
    if (p === 'sash') out.push(`<rect width="100" height="100" fill="${a}"/><path d="M-10 18L18 -10L110 82L82 110Z" fill="${b}"/>`)
    if (p === 'diag') out.push(`<path d="M0 0H100L0 100Z" fill="${a}"/><path d="M100 0V100H0Z" fill="${b}"/>`)
    if (p === 'band') out.push(`<rect width="100" height="100" fill="${a}"/><rect x="0" y="22" width="100" height="14" fill="${b}"/>`)
    if (p === 'centre') out.push(`<rect width="100" height="100" fill="${a}"/><rect x="36" y="0" width="28" height="100" fill="#ffffff"/><rect x="40" y="0" width="20" height="100" fill="${b}"/>`)
    // (owner 12-02, more detailed: a fine dark seam between the shirt's colours, and the rule a proper trim, keylined
    // either side with its lit top edge)
    if (p === 'stripes') for (let x = 9; x < 100; x += 16) out.push(`<path d="M${x} 0V100M${x + 8} 0V100" stroke="#000" stroke-width=".5" opacity=".3"/>`)
    if (p === 'hoops') for (let y = 6; y < 100; y += 14) out.push(`<path d="M0 ${y}H100M0 ${y + 7}H100" stroke="#000" stroke-width=".5" opacity=".3"/>`)
    if (p === 'halves') out.push(`<path d="M50 0V100" stroke="#000" stroke-width=".6" opacity=".35"/>`)
    out.push(`<rect x="0" y="58" width="100" height="5" fill="#000" opacity=".18"/></g>` + trim(55.4, look))
  }
  if (kind === 'club') {
    // the enamel's fine engine-turned grain across the field, too faint to read as a pattern
    const g = lum(look.f) > 0.55 ? '#000' : '#fff'
    let d = ''
    for (let x = -100; x < 100; x += 2.6) d += `M${f1(x)} 0L${f1(x + 100)} 100`
    out.push(`<path d="${d}" stroke="${g}" stroke-width=".45" opacity="${lum(look.f) > 0.55 ? 0.05 : 0.06}"/>`)
  }
  if (kind === 'club' && !look.k) {
    // a plain shirt: the crest's base in the field's deeper shade under the same trim (its colours, a hem's two bands)
    out.push(`<path d="M0 71H100V100H0Z" fill="${shade(look.f, lum(look.f) > 0.6 ? 0.88 : 0.78)}"/><rect x="0" y="73" width="100" height="4" fill="#000" opacity=".16"/>` + trim(68.6, look))
  }
  return out.join('')
}


// a club crest's trim across the field: a band in the second colour, keylined, lit along its top edge
function trim(y, look) {
  const c = dist(look.r, look.f) < 50 ? (lum(look.f) > 0.5 ? shade(look.f, 0.5) : '#ffffff') : look.r
  return `<rect x="0" y="${f1(y - 0.7)}" width="100" height="5" fill="#0a0c0f" opacity=".7"/>` +
    `<rect x="0" y="${f1(y)}" width="100" height="3.6" fill="${c}"/>` +
    `<rect x="0" y="${f1(y)}" width="100" height=".7" fill="#fff" opacity="${lum(c) > 0.7 ? 0.5 : 0.35}"/>`
}

// ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────────────────
let seq = 0
// (owner 12-02: ids from what's drawn, not a counter: the same picture comes out the same text, so the browser keeps one
// image for it instead of a new one each time it's drawn; the slowdown over a long session)
const hid = (...a) => { const s = JSON.stringify(a); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
// The place on a ribbon across the badge's lower half (owner 11-30: "use our logos ... instead of just MIN, to add
// context"): the team's city, school or club town in the badges' face on a band in its second colour, its tails
// folded back behind the shield. Only where the badge is drawn big enough to read it (teamBadgeSvg).
const placeText = p => String(p ?? '').replace(/\s*\(.*?\)\s*/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').replace(/ø/gi, 'O').replace(/ł/gi, 'L').replace(/ı/g, 'I')
  .toUpperCase().replace(/[-/]/g, ' ').replace(/[^A-Z0-9& ]/g, '').replace(/\s+/g, ' ').trim()
// (a long school's name the way a scoreboard shortens it: "SE MISSOURI ST", "N CAROLINA CENTRAL")
const fitPlace = t => {
  if (t.length <= 14) return t
  t = t.replace(/ UNIVERSITY$/, '').replace(/ STATE\b/g, ' ST').replace(/\bINTERNATIONAL\b/, 'INTL')
  if (t.length > 14) t = t.replace(/\b(NORTH|SOUTH|EAST|WEST)(?:ERN)?(?= )/g, w => w[0]).replace(/\bSOUTHEAST\b/, 'SE').replace(/\bSOUTHWEST\b/, 'SW').replace(/\bNORTHEAST\b/, 'NE').replace(/\bNORTHWEST\b/, 'NW')
  return t
}
function ribbon(look, place, u, kind = '') {
  const t = fitPlace(placeText(place))
  if (!t) return ''
  const y = 59, h = 17, tl = y + 4, th = h
  // the band in the rim's colour (the team's second), unless that's too close to the field to show: then a dark one
  const band = dist(look.r, look.f) < 60 ? shade(look.f, 0.45) : look.r
  const tail = shade(band, 0.62), fold = shade(band, 0.4)
  const ink = readOn(band, [look.f, look.i, '#ffffff', '#16181b'], 3.2)
  const out = [
    // the tails behind, a notch in each, and the fold where they meet the band
    `<path d="M1 ${tl}H12V${tl + th}H1L5 ${f1(tl + th / 2)}Z" fill="${tail}" stroke="#0a0c0f" stroke-width="1.4" stroke-linejoin="round"/>`,
    `<path d="M99 ${tl}H88V${tl + th}H99L95 ${f1(tl + th / 2)}Z" fill="${tail}" stroke="#0a0c0f" stroke-width="1.4" stroke-linejoin="round"/>`,
    `<path d="M8 ${y + h}L12 ${tl + th}V${y + h}Z" fill="${fold}"/><path d="M92 ${y + h}L88 ${tl + th}V${y + h}Z" fill="${fold}"/>`,
    `<linearGradient id="${u}rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(band, '#ffffff', 0.22)}"/><stop offset=".5" stop-color="${band}"/><stop offset="1" stop-color="${shade(band, 0.78)}"/></linearGradient>`,
    `<rect x="8" y="${y}" width="84" height="${h}" fill="url(#${u}rb)" stroke="#0a0c0f" stroke-width="1.4"/>`,
    `<path d="M9 ${y + 1.6}H91" stroke="#fff" stroke-width=".7" opacity=".45"/>`,
    // (a club's ribbon: a fine pin line in the field's colour just inside each edge, a crest's ribbon detail)
    kind === 'club' ? `<path d="M10 ${y + 3}H90M10 ${y + h - 3}H90" stroke="${dist(look.f, band) < 60 ? ink : look.f}" stroke-width=".6" opacity=".6"/>` : '',
    word('mono', t, 50, y + h / 2 + 0.3, 10.5, 76, { fill: ink, bold: 0.8, track: t.length > 10 ? 2 : 5, id: u + 'p' }),
  ]
  return out.join('')
}

// ── College: a letterman's patch ────────────────────────────────────────────────────────────────────────────────
// (owner 12-01: "make the college logos better, look a little collegiate") A sewn felt patch, not an enamel pin:
// a crest with scooped top corners, its felt border in the school's second colour with a running stitch through it
// and a second stitch just inside, the abbreviation in chenille block letters set on a gentle arch, and the school's
// name on a banner that bows the other way below it. Drawn 22px or under: the patch, its border and straight letters.
const PATCH = 'M10 23Q21.5 22 22.5 10H77.5Q78.5 22 90 23V53C90 73 72 84 50 93C28 84 10 73 10 53Z'
const patchEl = (attrs, tf = '') => `<path d="${PATCH}"${tf ? ` transform="${tf}"` : ''} ${attrs}/>`
// a word along a circle: arch (the centre below, the letters fanned like a varsity arch) or bow (the centre above,
// the letters riding a banner that dips). cy is the word's centre at the middle of the arc. Same layers as word().
function arcWord(set, text, cx, cy, h, maxW, R, o = {}) {
  const { fill = '#fff', bold = 0, line = null, lw = 0, line2 = null, lw2 = 0, shadow = 0, track = 0, bow = false, id } = o
  const S = GLYPHS[set], at = []
  let x = 0, first = null, right = 0
  for (const c of String(text ?? '').toUpperCase()) {
    const g = S.g[c]
    if (!g) { x += 22 + track; continue }
    const [adv, l, r, d] = g
    if (first == null) first = l
    at.push({ m: x + (l + r) / 2 - first, c: (l + r) / 2, d }); right = x + r - first; x += adv + track
  }
  if (!at.length) return ''
  const pad = bold + (line ? lw : 0) + (line2 ? lw2 : 0)
  const k = Math.min(h / (S.cap + 2 * pad), maxW / (right + 2 * pad))
  const oy = bow ? cy - R : cy + R
  const parts = at.map(g => {
    const th = ((g.m - right / 2) * k) / R
    const px = cx + R * Math.sin(th), py = oy + (bow ? 1 : -1) * R * Math.cos(th)
    return `<path d="${g.d}" transform="translate(${f1(px)} ${f1(py)}) rotate(${((bow ? -th : th) * 180 / Math.PI).toFixed(2)}) scale(${k.toFixed(4)}) translate(${f1(-g.c)} ${f1(S.cap / 2)})"/>`
  }).join('')
  const sw = w => `stroke-width="${f1(w)}" stroke-linejoin="miter" stroke-miterlimit="3"`
  const use = attrs => `<use href="#${id}" ${attrs}/>`
  let out = `<defs><g id="${id}">${parts}</g></defs>`
  if (shadow) out += use(`fill="#000" stroke="#000" ${sw(2 * pad + 3)} opacity="${shadow}" transform="translate(.5 1.3)"`)
  if (line2) out += use(`fill="${line2}" stroke="${line2}" ${sw(2 * (bold + lw + lw2))}`)
  if (line) out += use(`fill="${line}" stroke="${line}" ${sw(2 * (bold + lw))}`)
  return out + use(`fill="${fill}"${bold ? ` stroke="${fill}" ${sw(2 * bold)}` : ''}`)
}
// the school's name on a banner bowed under the letters, its tails folded back behind the patch
function patchBanner(look, place, u) {
  const t = fitPlace(placeText(place))
  if (!t) return ''
  const cx = 50, cy = 71, R = 92, hh = 8.2, half = 40, oy = cy - R
  const band = dist(look.r, look.f) < 60 ? shade(look.f, 0.45) : look.r
  const tail = shade(band, 0.62), fold = shade(band, 0.38)
  const ink = readOn(band, [look.f, look.i, '#ffffff', '#16181b'], 3.2)
  const a = half / R, P = (th, r) => `${f1(cx + r * Math.sin(th))} ${f1(oy + r * Math.cos(th))}`
  const deg = a * 180 / Math.PI
  // a tail in the end's own frame (x along the banner, outward; y down), folded back and dropped a little
  const tailAt = side => {
    const [ex, ey] = P(side * a, R).split(' ')
    return `<g transform="translate(${ex} ${ey}) rotate(${f1(-side * deg)}) scale(${side} 1)">` +
      `<path d="M-5 ${f1(-hh + 4)}H11L7.5 4L11 ${f1(hh + 4)}H0L-5 ${f1(hh)}Z" fill="${tail}" stroke="#0a0c0f" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<path d="M-5 ${f1(hh)}L0 ${f1(hh)}V${f1(hh + 4)}Z" fill="${fold}"/></g>`
  }
  return tailAt(-1) + tailAt(1) +
    `<linearGradient id="${u}rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(band, '#ffffff', 0.18)}"/><stop offset=".5" stop-color="${band}"/><stop offset="1" stop-color="${shade(band, 0.8)}"/></linearGradient>` +
    `<path d="M${P(-a, R - hh)}A${R - hh} ${R - hh} 0 0 0 ${P(a, R - hh)}L${P(a, R + hh)}A${R + hh} ${R + hh} 0 0 1 ${P(-a, R + hh)}Z" fill="url(#${u}rb)" stroke="#0a0c0f" stroke-width="1.3" stroke-linejoin="round"/>` +
    // the banner's own stitching, just inside its edges
    `<g fill="none" stroke="${ink}" stroke-width=".55" stroke-dasharray="1.6 1.3" opacity=".5"><path d="M${P(-a + 0.02, R - hh + 1.9)}A${R - hh + 1.9} ${R - hh + 1.9} 0 0 0 ${P(a - 0.02, R - hh + 1.9)}"/><path d="M${P(-a + 0.02, R + hh - 1.9)}A${R + hh - 1.9} ${R + hh - 1.9} 0 0 0 ${P(a - 0.02, R + hh - 1.9)}"/></g>` +
    arcWord('mono', t, cx, cy + 0.2, 9.6, 2 * half - 8, R, { fill: ink, bold: 0.8, track: t.length > 10 ? 2 : 5, bow: true, id: u + 'p' })
}
function patchBadge(look0, t, u, small, place = '') {
  let look = look0
  const rib = !small && !!placeText(place) && placeText(place) !== t
  const n = t.length
  // the felt border: the second colour, flat (felt, not metal), lit only faintly from the top
  const rimW = small ? 9 : 7.5
  // (a black border lifted a little, so its edge still shows on the app's dark screens)
  const felt = lum(look.r) < 0.012 ? mix(look.r, '#ffffff', 0.16) : look.r
  const thread = readOn(felt, [look.f, look.i, '#ffffff', '#16181b'], 2.2)
  const fLo = shade(look.f, 0.82), fHi = mix(look.f, '#ffffff', 0.06)
  // (the letters always read against the field: the team's ink if it stands out, else white or near-black; owner 12-01,
  // DUKE and CONN were hard to read)
  look = { ...look, i: readOn(look.f, [look.i, '#ffffff', '#111317'], 4.5) }
  // the chenille: the letters' face looped, a faint darker knot on a grid
  const knot = lum(look.i) > 0.5 ? shade(look.i, 0.8) : mix(look.i, '#ffffff', 0.18)
  const out = [
    `<defs><clipPath id="${u}c">${patchEl('')}</clipPath>` +
    `<linearGradient id="${u}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(felt, '#ffffff', 0.12)}"/><stop offset="1" stop-color="${shade(felt, 0.84)}"/></linearGradient>` +
    `<linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fHi}"/><stop offset="1" stop-color="${fLo}"/></linearGradient>` +
    (small ? '' : `<pattern id="${u}k" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${look.i}"/><circle cx="1.8" cy="1.8" r="1.5" fill="${knot}" opacity=".4"/><circle cx="5.3" cy="5.3" r="1.5" fill="${knot}" opacity=".4"/></pattern>`) + '</defs>',
    patchEl(`fill="#0a0c0f" stroke="#0a0c0f" stroke-width="${rimW + (small ? 4.4 : 3.2)}" stroke-linejoin="round"`),
    patchEl(`fill="url(#${u}f)"`),
    patchEl(`fill="none" stroke="url(#${u}r)" stroke-width="${rimW}" stroke-linejoin="round"`),
  ]
  if (!small) {
    // the running stitch through the border, and a second one sewn just inside it on the field
    out.push(patchEl(`fill="none" stroke="${thread}" stroke-width="1.05" stroke-dasharray="2.6 1.9" stroke-linecap="round" opacity=".9"`))
    out.push(patchEl(`fill="none" stroke="${look.r}" stroke-width=".9" stroke-dasharray="2.2 1.8" stroke-linecap="round" opacity=".7"`, 'translate(50 52) scale(.84) translate(-50 -52)'))
  }
  // the letters: chenille block on felt, the inner felt outline and a dark keyline; arched over the banner
  if (small) out.push(word('mono', t, 50, 46, n >= 4 ? 34 : n >= 3 ? 36 : 40, 80, { fill: look.i, line: look.l, lw: 4, line2: '#0a0c0f', lw2: 2, bold: 0.8, track: 5, id: u + 'm' }))
  else {
    const [cy, h, maxW, R] = rib ? [38, n >= 4 ? 24 : n >= 3 ? 25 : 28, 64, 92] : [47, n >= 4 ? 30 : n >= 3 ? 29 : 33, 74, 100]
    out.push(arcWord('varsity', t, 50, cy, h, maxW, R, { fill: `url(#${u}k)`, line: look.l, lw: 4, line2: '#0a0c0f', lw2: 1.8, bold: 3, track: 3, shadow: 0.3, id: u + 'm' }))
    // a soft light across the top of the felt, and the border's lit edge
    out.push(`<g clip-path="url(#${u}c)"><path d="M-5 -5H105V16L-5 44Z" fill="#fff" opacity="${lum(look.f) > 0.5 ? 0.1 : 0.05}"/></g>`)
  }
  if (rib) out.push(patchBanner(look, place, u))
  return out.join('')
}

// ── A nation: its flag (owner 12-02: "for world cup country logos just make it their stylized country flag") ─────
// The flag (lib/flagArt.js) at 3:2 in a pin's frame, finished like the club crests: a soft drop shadow, a dark
// keyline, a brushed-silver rim, the cloth sunk a little inside it with a fine dark inline, and a pane of light
// across its top. No code on it: the flag says who it is. Drawn 22px or under: a heavier keyline and rim, no sheen.
function flagBadge(t, colors, u, small) {
  const x = 5, y = 20, w = 90, h = 60, rx = small ? 6 : 4.5
  const rimW = small ? 4 : 3, key = small ? 2.4 : 1.5
  const box = attrs => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${attrs}/>`
  const out = [
    `<defs><clipPath id="${u}c">${box('')}</clipPath>` +
    `<linearGradient id="${u}r" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".45" stop-color="#bcc4cc"/><stop offset="1" stop-color="#6f7881"/></linearGradient></defs>`,
    small ? '' : box(`fill="#000" opacity=".38" transform="translate(0 2.6)" stroke="#000" stroke-width="${rimW + 3}"`),
    box(`fill="#0a0c0f" stroke="#0a0c0f" stroke-width="${rimW + 2 * key}"`),
    `<g clip-path="url(#${u}c)"><g transform="translate(${x} ${y}) scale(${w / 150})">${flagArt(t, colors)}</g>`,
  ]
  if (!small) {
    // the cloth sunk inside the rim (a shadow under its top edge), its fine dark inline, and the light across the top
    out.push(box(`fill="none" stroke="#000" stroke-width="${rimW + 2}" opacity=".16" transform="translate(0 .8)"`))
    out.push(`<path d="M0 0H100V38L0 62Z" fill="#fff" opacity=".1"/>`)
  }
  out.push('</g>')
  out.push(`<rect x="${x + rimW / 2 + 0.3}" y="${y + rimW / 2 + 0.3}" width="${w - rimW - 0.6}" height="${h - rimW - 0.6}" rx="${Math.max(1, rx - rimW / 2)}" fill="none" stroke="#000" stroke-width=".7" opacity=".5"/>`)
  out.push(box(`fill="none" stroke="url(#${u}r)" stroke-width="${rimW}"`))
  if (!small) out.push(`<path d="M${x + rx} ${y - rimW / 2 + 0.5}H${x + w - rx}" stroke="#fff" stroke-width=".7" opacity=".7"/>`)
  // the code over the flag (owner 12-02): white block letters in a heavy dark outline, readable on any flag
  out.push(word('mono', String(t ?? '').slice(0, 3), 50, 51, small ? 36 : 32, 84, { fill: '#ffffff', line: '#0a0c0f', lw: small ? 5 : 4.4, bold: 1.2, track: 5, stretch: 1.06, shadow: small ? 0 : 0.35, id: u + 'fc' }))   // (styled like the club crests' letters, owner 12-02)
  return out.join('')
}

function badge(kind, look, t, u, small, place = '') {
  if (kind === 'patch') return patchBadge(look, t, u, small, place)
  if (kind === 'flag') return flagBadge(t, look.c ?? [look.f, look.r], u, small)
  const rimW = small ? 7 : 6, key = small ? 2.2 : 1.6
  const rimHi = mix(look.r, '#ffffff', lum(look.r) > 0.6 ? 0.5 : 0.35), rimLo = shade(look.r, lum(look.r) > 0.6 ? 0.72 : 0.6)
  const fHi = mix(look.f, '#ffffff', lum(look.f) < 0.03 ? 0.14 : 0.12), fLo = shade(look.f, 0.72)
  // a rim the same colour as the field (none given): lifted so the edge still shows
  // a club whose shirt has a pattern: the pattern below a rule, the letters on the plain field above it
  const banner = kind === 'club' && look.k && !small
  const n = t.length
  // with the place's ribbon across the lower half, the monogram moves up above it
  // (not where the place is the monogram already: Duke)
  const rib = !small && !!placeText(place) && placeText(place) !== t
  // the monogram: as big as the shape allows, smaller for three letters
  const [cy, h, maxW] = rib ? (kind === 'round' ? [37, n >= 3 ? 25 : 29, 58] : kind === 'club' ? [35, n >= 3 ? 24 : 28, 60] : [36, n >= 3 ? 26 : 30, 62])
    : kind === 'round' ? [50, n >= 3 ? 30 : 36, 60] : kind === 'club' ? (banner ? [35, n >= 3 ? 24 : 28, 58] : [46, n >= 3 ? 30 : 36, 62])
    : kind === 'pro' ? [small ? 44 : 41, n >= 3 ? (small ? 34 : 29) : (small ? 38 : 34), small ? 70 : 64] : [small ? 44 : 40, n >= 3 ? (small ? 32 : 29) : (small ? 38 : 34), small ? 70 : 64]
  // the letters: a collegiate block on the football crests and the college shields, the app's condensed face on
  // the roundel and the club crest, and on every badge drawn small (it holds up best at 20px)
  const varsity = !small && (kind === 'pro' || kind === 'shield')
  const ink = look.i
  const out = [
    `<defs><clipPath id="${u}c">${shapeEl(kind, '')}</clipPath>` +
    `<linearGradient id="${u}r" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${rimHi}"/><stop offset=".45" stop-color="${look.r}"/><stop offset="1" stop-color="${rimLo}"/></linearGradient>` +
    `<linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fHi}"/><stop offset=".55" stop-color="${look.f}"/><stop offset="1" stop-color="${fLo}"/></linearGradient></defs>`,
    // (owner 12-02: the live badges perfected: more depth) a soft drop shadow under the badge
    small ? '' : shapeEl(kind, `fill="#000" opacity=".38" transform="translate(0 2.6)" stroke="#000" stroke-width="${rimW + 3}" stroke-linejoin="round"`),
    // the keyline, the field and its pattern, the pin line, then the rim over its edge
    shapeEl(kind, `fill="#0a0c0f" stroke="#0a0c0f" stroke-width="${rimW + 2 * key}" stroke-linejoin="round"`),
    shapeEl(kind, `fill="url(#${u}f)"`),
    `<g clip-path="url(#${u}c)">`,
    small && kind !== 'pro' ? '' : pattern(kind, look, u, rib),
    look.p && !small ? shapeEl(kind, `fill="none" stroke="${look.p}" stroke-width="${rimW + 4.4}"`) : '',
    '</g>',
    shapeEl(kind, `fill="none" stroke="url(#${u}r)" stroke-width="${rimW}" stroke-linejoin="round"`),
  ]
  out.push(word(varsity ? 'varsity' : 'mono', t, 50, cy, h, maxW, { fill: ink, line: look.l, lw: small ? 4 : 3.2, line2: '#0a0c0f', lw2: small ? 2 : 1.6, bold: varsity ? 3 : 0.8, track: varsity ? 3 : 5, shadow: small ? 0 : 0.35, id: u + 'm' }))
  if (!small) {
    // the sheen: a pane of light across the top left, and a lit edge just inside the rim
    out.push(`<g clip-path="url(#${u}c)"><path d="M-5 -5H105V20L-5 60Z" fill="#fff" opacity="${lum(look.f) > 0.5 ? 0.16 : 0.09}"/></g>`)
    // the rim's lit edge
    out.push(shapeEl(kind, `fill="none" stroke="#fff" stroke-width=".7" opacity=".4" transform="translate(50 50) scale(1.04) translate(-50 -50)"`))
    // the field sunk inside the rim: a dark inner ring, and a bevel on the rim's inside edge
    out.push(`<g clip-path="url(#${u}c)">` + shapeEl(kind, `fill="none" stroke="#000" stroke-width="${rimW + 5}" opacity=".26" transform="translate(0 1.4)"`) + '</g>')
    if (kind === 'club') {
      // (owner 12-02, a real club crest's craft) an inner border: a fine ring in the second colour set inside the rim
      // on its own dark keyline, a hair of light on its inside edge
      const ir = dist(look.r, look.f) < 50 ? (lum(look.f) > 0.5 ? shade(look.f, 0.5) : '#ffffff') : look.r
      const at = k => `transform="translate(50 52) scale(${k}) translate(-50 -52)"`
      out.push(shapeEl(kind, `fill="none" stroke="#0a0c0f" stroke-width="2.9" opacity=".75" ${at(0.86)}`))
      out.push(shapeEl(kind, `fill="none" stroke="${ir}" stroke-width="1.3" ${at(0.86)}`))
      out.push(shapeEl(kind, `fill="none" stroke="#fff" stroke-width=".5" opacity=".3" ${at(0.835)}`))
    } else {
      out.push(shapeEl(kind, `fill="none" stroke="#000" stroke-width="1" opacity=".42" transform="translate(50 50) scale(.9) translate(-50 -50)"`))
      out.push(shapeEl(kind, `fill="none" stroke="#fff" stroke-width=".9" opacity=".26" transform="translate(50 50) scale(.93) translate(-50 -50)"`))
    }
  }
  if (rib) out.push(ribbon(look, place, u, kind))
  return out.join('')
}

// A team's badge. { league: 'nfl'|'nba'|'cfb'|'cbb'|'soc'|'nat'|'mlb'|'conf', team: 'KC', colors: [c1, c2] (any
// team without a hand-set look), chip: a small plate under it ('HC' on a coach), size }
const prep = (league, team, colors) => {
  const t = String(team ?? '').toUpperCase().replace(/[^A-Z0-9&]/g, '').slice(0, 4)
  const kind = league === 'conf' ? 'shield' : kindOf(league), look = badgeLook(league, t, colors)
  if (kind === 'flag' && colors?.[0]) look.c = colors   // (a nation the flags don't know: its own colours, in order)
  return [kind, look, t]
}
// the badge's drawing on its own (100 × 100 units), for a picture that sets it in a corner (lib/jerseyArt.js)
export function badgeBody({ league = 'nfl', team = '', colors, small = false } = {}) {
  // (an NFL or NBA team's letter mark, lib/letterMark.js and letterMarkNba.js, set in the top of the 100-unit box so a jersey can stand over its corner)
  const lm = league === 'nfl' ? letterMarkSvg(team) : league === 'nba' ? nbaLetterMarkSvg(team) : league === 'mlb' ? mlbLetterMarkSvg(team) : league === 'cfb' || league === 'cbb' ? collegeMarkSvg(team, colors) : league === 'soc' ? soccerMarkSvg(team, colors) : null
  if (lm) return `<g transform="translate(-4 -20) scale(${(108 / 512).toFixed(4)})">${lm.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`
  if (league === 'nfl') return `<g transform="translate(50 50) scale(1.06) translate(-50 -50)">${drawPatch(team, { size: 200 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`   // (the flat direction here too: the jersey cards' corner badge)
  const [kind, look, t] = prep(league, team, colors)
  return badge(kind, look, t, 'c' + hid(league, team, colors, small) + '_', small)
}

// the badge's own letters alone, no shape (owner 12-01: "use the same 3 letters that are on that team's logo for the
// jerseys and helmets"): the monogram in the badge's face and colours, centred in a 100 x 100 box
export function badgeLetters({ league = 'nfl', team = '', colors } = {}) {
  const [kind, look, t] = prep(league, team, colors)
  const varsity = kind === 'pro' || kind === 'shield' || kind === 'patch'
  return word(varsity ? 'varsity' : 'mono', t, 50, 50, t.length >= 3 ? 44 : 54, 96, { fill: look.i, line: look.l, lw: 3.2, line2: '#0a0c0f', lw2: 1.6, bold: varsity ? 3 : 0.8, track: varsity ? 3 : 5, id: 'gl' + (++seq).toString(36) })
}

// place: the team's city, school or club town (lib/appArt.js, from data/jersey-index.json), on a ribbon where the
// badge is drawn over 60px; 41-60px the badge without it, 40px or under the small drawing
export function teamBadgeSvg({ league = 'nfl', team = '', colors, chip = '', size = 200, place = '' } = {}) {
  // (owner 12-02: the flat premium direction on football's badges, to judge in the game before it goes everywhere)
  if (league === 'nfl' && !chip) return drawPatch(team, { size, place: place || undefined }).replace('viewBox="0 0 100 100"', 'viewBox="1.2 1.2 97.6 97.6"')   // (a size up, owner 12-02)   // (owner 12-02: the heritage patch on local, to judge)
  const u = 'b' + hid(league, team, colors, chip, size, place) + '_'
  const [kind, look, t] = prep(league, team, colors)
  if (kind === 'flag') place = ''   // (a flag carries no ribbon)
  const both = (body, bodySm) => (placeText(place) && placeText(place) !== t && !chip
    ? `<style>.s,.m{display:none}@media (max-width:60px){.l{display:none}.m{display:inline}}@media (max-width:22px){.m{display:none}.s{display:inline}}</style><g class="l">${badge(kind, look, t, u + 'p', false, place)}</g><g class="m">${body}</g><g class="s">${bodySm}</g>`
    : `<style>.s{display:none}@media (max-width:22px){.l{display:none}.s{display:inline}}</style><g class="l">${body}</g><g class="s">${bodySm}</g>`)
  if (chip) {
    // a coach: the badge a little smaller, his title on a dark plate across its foot
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><g transform="translate(12 2) scale(.76)">${badge(kind, look, t, u, false)}</g>` +
      `<rect x="28" y="76" width="44" height="18" rx="4" fill="#0a0c0f"/><rect x="29.5" y="77.5" width="41" height="15" rx="3" fill="#20262d" stroke="${look.r}" stroke-width="1"/>` +
      word('mono', chip, 50, 85, 9, 34, { fill: '#e8ecef', id: u + 'h' }) + '</svg>'
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">` +
    `<g transform="translate(50 50) scale(1.06) translate(-50 -50)">` + both(badge(kind, look, t, u + 'l', false), badge(kind, look, t, u + 's', true)) + '</g></svg>'   // (a size up, owner 12-02)
}

// A conference: its three letters on the slanted tag the app used before the badges (owner 11-25 and 11-27: a
// conference must not look like a team), finished like the badges: a dark keyline, a brushed-silver rim, a graphite
// plate lit from above, a silver stripe along its foot and the letters in the badges' face. Drawn 40px or under the
// sheen and the stripe's highlight drop out.
export function confTagSvg({ text = '', size = 200 } = {}) {
  const u = 'f' + hid('conf', text, size) + '_'
  const t = String(text).toUpperCase().replace(/[^A-Z0-9&]/g, '').slice(0, 4)
  const x = 6, y = 28, w = 82, h = 44, d = h * 0.24
  const plate = i => `M${f1(x + d + i)} ${f1(y + i)}H${f1(x + w + d - i)}L${f1(x + w - i)} ${f1(y + h - i)}H${f1(x + i)}Z`
  const sh = 7
  const body = small => `<path d="${plate(-1.6)}" fill="#0a0c0f"/>` +
    `<path d="${plate(0)}" fill="url(#${u}r)"/>` +
    `<path d="${plate(2.6)}" fill="url(#${u}f)"/>` +
    // the stripe along the foot
    `<path d="M${f1(x + 2.6 + d * (sh + 2.6) / h)} ${f1(y + h - 2.6 - sh)}H${f1(x + w + d * (sh + 2.6) / h - 2.6)}L${f1(x + w - 2.6)} ${f1(y + h - 2.6)}H${f1(x + 2.6)}Z" fill="url(#${u}r)"/>` +
    (small ? '' : `<path d="M${f1(x + d + 4)} ${f1(y + 4.4)}H${f1(x + w + d - 4)}" stroke="#fff" stroke-width=".9" opacity=".4"/>` +
      `<path d="M${f1(x + d + 2.6)} ${f1(y + 2.6)}H${f1(x + w + d - 2.6)}L${f1(x + w - 2.6 - d * 0.45)} ${f1(y + h * 0.45)}H${f1(x + 2.6 + d * 0.55)}Z" fill="#fff" opacity=".07"/>`) +
    word('mono', t, x + w / 2 + d * 0.5, y + (h - sh) / 2 + 1, small ? 26 : 23, w * (small ? 0.74 : 0.66), { fill: '#eef1f3', line: '#0a0c0f', lw: small ? 4 : 3, bold: 0.6, track: 5, shadow: small ? 0 : 0.3, id: u + (small ? 's' : 'l') })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>` +
    `<linearGradient id="${u}r" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#f1f4f6"/><stop offset=".45" stop-color="#b4bcc4"/><stop offset="1" stop-color="#6c747d"/></linearGradient>` +
    `<linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b434c"/><stop offset=".6" stop-color="#262c33"/><stop offset="1" stop-color="#191d22"/></linearGradient></defs>` +
    `<style>.s{display:none}@media (max-width:40px){.l{display:none}.s{display:inline}}</style><g class="l">${body(false)}</g><g class="s">${body(true)}</g></svg>`
}

// ── The premium flat mark (owner 12-02, a direction to approve before it goes everywhere) ─────────────────────────
// Real team marks are flat: 2–3 solid colours, sharp geometry, custom-feeling letters, one thin keyline at most, no
// gloss, gradients, bevels or drop shadows. A sharp modern shield (chamfered shoulders, a long point), the field in
// the team's colour with its lower third a flat darker tone split off by a thin accent bar, an inset keyline, and the
// letters in heavy condensed caps, tightly set, in the team's number colour with no outline.
export function flatBadgeSvg({ league = 'nfl', team = '', colors, size = 200, place = '' } = {}) {
  // v2 (owner 12-02: "not detailed enough, not AAA"): a pro sports mark's layering, still flat (no gloss, gradients
  // or blur): a dark outer keyline, a ring in the team's second colour, a fine white inline, a two-tone field split
  // by an accent bar with a flat hatch in its lower half, a peak at the crown, the letters in heavy condensed caps
  // with a white inline, a dark outline and a hard offset block shadow, and the city on a folded banner
  const u = 'f' + hid('flat', league, team, colors) + '_'
  const [, look, t] = prep(league, team, colors)
  const S = 'M18 8H82L92 18V52C92 70 76 84 50 94C24 84 8 70 8 52V18Z'
  const ink = '#0a0c0f'
  const lo = lum(look.f) < 0.006 ? mix(look.f, '#ffffff', 0.1) : shade(look.f, 0.68)
  const acc = dist(look.r, look.f) < 50 ? (lum(look.f) > 0.5 ? shade(look.f, 0.45) : '#ffffff') : look.r
  const n = t.length, city = fitPlace(placeText(place))
  const sc = (k, d = S) => `transform="translate(50 50) scale(${k}) translate(-50 -50)"`
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs><clipPath id="${u}c"><path d="${S}" ${sc(0.86)}/></clipPath>` +
    `<pattern id="${u}h" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.1" height="3" fill="#000" opacity=".14"/></pattern></defs>`
  // the frame: keyline, the second colour's ring, the white inline
  o += `<path d="${S}" fill="${ink}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>`
  o += `<path d="${S}" fill="${acc}" ${sc(0.95)}/>`
  o += `<path d="${S}" fill="#ffffff" ${sc(0.9)}/>`
  // the field
  o += `<path d="${S}" fill="${look.f}" ${sc(0.86)}/>`
  o += `<g clip-path="url(#${u}c)"><rect x="0" y="63" width="100" height="40" fill="${lo}"/><rect x="0" y="63" width="100" height="40" fill="url(#${u}h)"/>` +
    `<rect x="0" y="60.4" width="100" height="1.2" fill="${ink}" opacity=".5"/><rect x="0" y="61.2" width="100" height="2.6" fill="${acc}"/>` +
    // the crown's peak: a chevron of the second colour under the top edge
    `<path d="M38 13L50 21L62 13V17L50 25L38 17Z" fill="${acc}"/></g>`
  // the letters: block shadow, dark outline, white inline, the fill
  const cy = city ? 42 : 46, h = n >= 3 ? 26 : 31, mw = 60
  o += word('mono', t, 51.4, cy + 1.8, h, mw, { fill: ink, line: ink, lw: 7, track: 1.5, stretch: 1.06, id: u + 'sh' })
  o += word('mono', t, 50, cy, h, mw, { fill: look.i, line: lum(look.i) > 0.7 ? ink : '#ffffff', lw: 3, line2: ink, lw2: 2.4, track: 1.5, stretch: 1.06, id: u + 'm' })
  // the city's banner across the lower band, its tails folded back
  if (city) {
    const by = 66, bh = 11
    const fold = shade(acc, 0.6), face = acc, txt = lum(acc) > 0.6 ? ink : '#ffffff'
    o += `<path d="M14 ${by + 2}H24V${by + bh + 2}H14L17.5 ${by + bh / 2 + 2}Z" fill="${fold}" stroke="${ink}" stroke-width="1" stroke-linejoin="round"/>`
    o += `<path d="M86 ${by + 2}H76V${by + bh + 2}H86L82.5 ${by + bh / 2 + 2}Z" fill="${fold}" stroke="${ink}" stroke-width="1" stroke-linejoin="round"/>`
    o += `<rect x="20" y="${by}" width="60" height="${bh}" fill="${face}" stroke="${ink}" stroke-width="1.2"/>`
    o += word('mono', city, 50, by + bh / 2, 6.2, 54, { fill: txt, track: 5, id: u + 'p' })
  }
  return o + '</svg>'
}
