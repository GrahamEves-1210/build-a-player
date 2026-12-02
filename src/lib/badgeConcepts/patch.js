// HERITAGE PATCH: a football team's badge drawn as a premium embroidered patch (badge concept, preview only:
// nothing in the game uses it). A round patch with a merrowed (overlocked) edge, a twill band carrying the city
// arched over in satin stitch with three stars at its foot, a chain-stitched ring, and a cream twill centre with
// the team's code in two-layer tackle twill. Only the team's colours and code: no mark, no mascot, no wordmark.
// Drawn 40px or under, the band's words, the thread textures and the fine stitching drop out and the code grows
// (a media query inside the SVG picks, so one picture serves every size when it's drawn as an image).
import { badgeLook } from '../teamBadge.js'
import { NFL_CHEST_PLACE } from '../teamPlace.js'
import { lum, dist, shade, mix } from '../artColor.js'
import GLYPHS from '../artGlyphs.js'

const f2 = n => (Math.round(n * 100) / 100).toString()
const CREAM = '#efe6d0'          // vintage thread white
const INK = '#14110d'
// the year each club was founded, split by a star at the foot of the band ("19 ★ 60")
const FOUNDED = {
  ARI: 1898, ATL: 1966, BAL: 1996, BUF: 1960, CAR: 1995, CHI: 1920, CIN: 1968, CLE: 1946, DAL: 1960, DEN: 1960,
  DET: 1930, GB: 1919, HOU: 2002, IND: 1953, JAX: 1995, KC: 1960, LV: 1960, LAC: 1960, LAR: 1937, MIA: 1966,
  MIN: 1961, NE: 1960, NO: 1967, NYG: 1925, NYJ: 1960, PHI: 1933, PIT: 1933, SF: 1946, SEA: 1976, TB: 1976,
  TEN: 1960, WAS: 1932,
}
let seq = 0
// (owner 12-02: ids from what's drawn, not a counter: the same picture comes out the same text, so the browser keeps one
// image for it instead of a new one each time it's drawn; the slowdown over a long session)
const hid = (...a) => { const s = JSON.stringify(a); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }

// a team colour as thread: pure white goes to cream, the rest stays the team's own
const thread = c => (lum(c) > 0.8 ? CREAM : c)

// ── lettering ───────────────────────────────────────────────────────────────────────────────────────────────────────
// a word's glyphs: [{ d, x (left of ink from the word's start), adv }], ink width, cap height
function glyphs(set, text, track) {
  const S = GLYPHS[set], out = []
  let x = 0, first = null, right = 0
  for (const ch of String(text).toUpperCase()) {
    const g = S.g[ch]
    if (!g) { x += 24 + track; continue }
    const [adv, l, r, d] = g
    if (first == null) first = l
    out.push({ d, x: x - first, l, w: r - l })
    right = x + r - first
    x += adv + track
  }
  return { list: out, w: right, cap: S.cap }
}

// a word set on a circle of radius R around (50, 50), its cap height h, centred on angle a0 (degrees, -90 = top).
// top: reading clockwise along the top; bottom: reading counter-clockwise along the foot (letters upright).
// Returns { svg, span } with the span in degrees; the word shrinks to fit maxSpan.
function arcWord(set, text, R, h, a0, maxSpan, track, attrs, bottom = false) {
  const G = glyphs(set, text, track)
  let k = h / G.cap
  // the arc length the word needs, measured at its middle line
  const span = w => (w * k / R) * 180 / Math.PI
  if (span(G.w) > maxSpan) k *= maxSpan / span(G.w)
  const total = G.w * k
  let s = ''
  for (const g of G.list) {
    const mid = (g.x + g.l + g.w / 2) * k                 // the glyph's centre along the word
    const along = (mid - total / 2) / R * 180 / Math.PI
    const a = bottom ? a0 - along : a0 + along
    const rad = a * Math.PI / 180
    const px = 50 + R * Math.cos(rad), py = 50 + R * Math.sin(rad)
    const rot = bottom ? a - 90 : a + 90
    // the glyph drawn with its centre at the origin: cap centred vertically
    const gx = -(g.l + g.w / 2)
    s += `<path d="${g.d}" transform="translate(${f2(px)} ${f2(py)}) rotate(${f2(rot)}) scale(${k.toFixed(4)}) translate(${f2(gx)} ${f2(G.cap / 2)})" ${attrs}/>`
  }
  return { svg: s, span: span(G.w) }
}

// a straight word centred on (cx, cy), its cap height h, never wider than maxW: { d, tf, k }
function flatWord(set, text, cx, cy, h, maxW, track, stretch = 1) {
  const G = glyphs(set, text, track)
  let k = Math.min(h / G.cap, maxW / (G.w * stretch))
  const kx = k * stretch
  const d = G.list.map(g => shiftPath(g.d, g.x)).join('')
  return { d, tf: `translate(${f2(cx - G.w * kx / 2)} ${f2(cy + G.cap * k / 2)}) scale(${kx.toFixed(4)} ${k.toFixed(4)})`, k }
}
const ARGS = { M: 2, L: 2, Q: 4, C: 6 }
function shiftPath(d, dx) {
  if (!dx) return d
  return d.replace(/([MLQC])([^MLQCZ]*)/g, (m, c, a) => {
    const n = a.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
    if (n.length !== ARGS[c]) return m
    return c + n.map((v, i) => (i % 2 ? v : Math.round((v + dx) * 10) / 10)).join(' ').replace(/ -/g, '-')
  })
}

// a five-point star centred on (cx, cy), outer radius r, its point aimed at angle a (degrees)
function star(cx, cy, r, a = -90) {
  const p = []
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.42 : r, t = (a + i * 36) * Math.PI / 180
    p.push(`${f2(cx + rr * Math.cos(t))} ${f2(cy + rr * Math.sin(t))}`)
  }
  return `M${p.join('L')}Z`
}

// ── the colours ─────────────────────────────────────────────────────────────────────────────────────────────────────
// dyed thread is a shade quieter than a screen colour: every team colour is pulled a touch toward a warm dark
const dye = c => (c === CREAM ? c : mix(c, '#2a241c', 0.08))
function palette(team) {
  const L = badgeLook('nfl', team)
  const band = dye(L.f)
  // the edge: the team's second colour, unless it can't show against the band (then cream)
  let edge = dye(thread(L.r))
  if (dist(edge, band) < 60) edge = CREAM
  // the code on the cream centre: the band's colour faced, the second colour behind it (a backing too close to the
  // cream or the face to show gives way to the letters' outline colour, then near-black)
  const face = lum(band) > 0.45 ? dye(shade(L.f, 0.55)) : band
  let back = dye(thread(L.r))
  if (dist(back, CREAM) < 90) back = L.l && dist(thread(L.l), CREAM) > 90 && dist(L.l, face) > 50 ? dye(L.l) : shade(face, 0.42)
  if (dist(back, face) < 50) back = lum(face) > 0.2 ? INK : mix(face, CREAM, 0.55)
  const word = lum(band) > 0.45 ? INK : CREAM            // the city's thread on the band
  // the ring round the cream centre: the edge colour, or the backing when the edge is cream
  const seam = edge === CREAM ? back : edge
  return { band, edge, face, back, word, seam }
}

const at = (R, a) => [50 + R * Math.cos(a * Math.PI / 180), 50 + R * Math.sin(a * Math.PI / 180)]

// ── the patch ───────────────────────────────────────────────────────────────────────────────────────────────────────
export function draw(team, { size = 200, place } = {}) {
  const t = String(team ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
  const city = String(place ?? NFL_CHEST_PLACE[t] ?? '').toUpperCase()
  const P = palette(t)
  const u = 'hp' + hid(t, size, city) + '_'
  const n = t.length
  const RO = 47.4, RE = 43, RB = 32.4   // (the centre wider for a bigger code, owner 12-02)          // outer edge, edge/band seam, band/centre seam
  const RM = (RE + RB) / 2 + 0.2
  const defs =
    // twill: a fine diagonal weave
    `<pattern id="${u}tw" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">` +
    `<rect width="1.4" height=".5" fill="#000" opacity=".12"/><rect y=".75" width="1.4" height=".25" fill="#fff" opacity=".07"/></pattern>` +
    // satin: long parallel floats catching the light
    `<pattern id="${u}sa" width=".8" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">` +
    `<rect width=".22" height="4" fill="#000" opacity=".08"/><rect x=".42" width=".14" height="4" fill="#fff" opacity=".1"/></pattern>` +
    // the merrowed edge rolled: dark at its seam, lit across its crown, falling off at the rim
    `<radialGradient id="${u}mr" cx="50" cy="50" r="${RO}" gradientUnits="userSpaceOnUse">` +
    `<stop offset="${f2(RE / RO - 0.005)}" stop-color="#000" stop-opacity=".5"/><stop offset="${f2((RE + 1.5) / RO)}" stop-color="#fff" stop-opacity=".18"/>` +
    `<stop offset="${f2((RE + 2.6) / RO)}" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>` +
    // a soft light across the whole patch from the top left, a falloff at the foot
    `<radialGradient id="${u}lt" cx="36" cy="24" r="82" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".09"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></radialGradient>` +
    // the cream centre sunk a hair below the band: shade under the seam
    `<radialGradient id="${u}cv" cx="50" cy="50" r="${RB}" gradientUnits="userSpaceOnUse"><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>`

  // the merrow stitches: slanted wraps all the way round the edge
  let merrow = ''
  const N = 168
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 360
    const [x1, y1] = at(RE + 0.2, a), [x2, y2] = at(RO - 0.2, a + 1.5)
    merrow += `M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`
  }

  // the city over the top; at the foot the founding year split by a star; a small diamond at each side
  const cityArc = city ? arcWord('mono', city, RM, 6.4, -90, 124, 22, `fill="${P.word}"`) : null
  const yr = String(FOUNDED[t] ?? '')
  let foot = star(...at(RM, 90), 3.2, -90), year = ''
  if (yr) {
    const half = s => arcWord('mono', s, RM, 5.6, 90, 40, 20, `fill="${P.word}"`, true)
    const w = half(yr.slice(0, 2)).span, gap = 9.5
    year = arcWord('mono', yr.slice(0, 2), RM, 5.6, 90 + gap + w / 2, 40, 20, `fill="${P.word}"`, true).svg +
      arcWord('mono', yr.slice(2), RM, 5.6, 90 - gap - w / 2, 40, 20, `fill="${P.word}"`, true).svg
  } else foot = [72, 90, 108].map((a, i) => star(...at(RM, a), i === 1 ? 3.1 : 2.3, a + 180)).join('')
  const stars = foot
  const dia = a => { const [x, y] = at(RM, a); return `M${f2(x)} ${f2(y - 1.3)}L${f2(x + 1.3)} ${f2(y)}L${f2(x)} ${f2(y + 1.3)}L${f2(x - 1.3)} ${f2(y)}Z` }
  const diamonds = cityArc ? dia(0) + dia(180) : ''

  // the code: tackle twill. The face over its backing, the backing edged in the face's thread, a soft lift under it
  const codeEl = tier => {
    // (owner 12-02: the code bigger and cleaner: the condensed block, not the ornate varsity)
    const c = tier === 'l' ? flatWord('mono', t, 50, 50.8, n >= 3 ? 33 : 37, 2 * RB * 0.76, 3, 1)
      : tier === 'm' ? flatWord('mono', t, 50, 50.8, n >= 3 ? 30 : 35, 2 * RB * 0.72, 3, 1)
        : flatWord('mono', t, 50, 50.5, n >= 3 ? 38 : 44, 64, 4, 1)   // (kept inside the disc: owner 12-02, 'cut off at the sides')
    const s = w => `stroke-width="${f2(w / c.k)}" stroke-linejoin="round"`
    const id = u + 'c' + tier
    const face = tier === 's' ? CREAM : P.face, back = tier === 's' ? P.edge === CREAM ? P.back : P.edge : P.back
    let o = `<g transform="${c.tf}"><defs><path id="${id}" d="${c.d}"/></defs>`
    if (tier === 'l') o += `<use href="#${id}" fill="#000" stroke="#000" ${s(5)} opacity=".22" transform="translate(${f2(0.35 / c.k)} ${f2(0.8 / c.k)})"/>`
    if (tier !== 's') o += `<use href="#${id}" fill="${face}" stroke="${face}" ${s(4.4)}/>`
    o += `<use href="#${id}" fill="${back}" stroke="${back}" ${s(tier === 's' ? 4 : 3.2)}/>`
    o += `<use href="#${id}" fill="${face}" stroke="${face}" ${s(tier === 's' ? 0.8 : 0.35)}/>`
    if (tier === 'l') o += `<use href="#${id}" fill="url(#${u}sa)"/>` +
''
    return o + '</g>'
  }

  const edgeRing = detail =>
    `<circle cx="50" cy="50" r="${RO}" fill="${P.edge}"/>` +
    (detail ? `<path d="${merrow}" stroke="#000" stroke-width=".42" opacity=".3" fill="none"/>` +
      `<path d="${merrow}" stroke="#fff" stroke-width=".16" opacity="${lum(P.edge) < 0.04 ? 0.4 : 0.22}" fill="none" transform="rotate(.8 50 50)"/>` : '') +
    `<circle cx="50" cy="50" r="${(RO + RE) / 2}" fill="none" stroke="url(#${u}mr)" stroke-width="${RO - RE}"/>`
  const centre = detail =>
    `<circle cx="50" cy="50" r="${RB + 0.8}" fill="#000" opacity=".3"/>` +
    `<circle cx="50" cy="50" r="${RB}" fill="${P.seam}"/>` +
    `<circle cx="50" cy="50" r="${RB - 1.5}" fill="${CREAM}"/>` +
    (detail ? `<circle cx="50" cy="50" r="${RB - 1.5}" fill="url(#${u}tw)"/>` +
      `<circle cx="50" cy="50" r="${RB - 2.9}" fill="none" stroke="${P.seam}" stroke-width=".4" stroke-dasharray=".9 .6" opacity=".7"/>` : '') +
    `<circle cx="50" cy="50" r="${RB - 1.5}" fill="url(#${u}cv)"/>`

  // embroidery stands off the cloth: a soft dark copy under it
  const raised = svg => `<g transform="translate(.22 .42)" opacity=".42">${svg.replace(/fill="#[0-9a-f]+"/gi, 'fill="#000"')}</g>${svg}`

  const big =
    `<circle cx="50.4" cy="51.3" r="${RO}" fill="#000" opacity=".42"/>` + edgeRing(true) +
    `<circle cx="50" cy="50" r="${RE}" fill="${P.band}"/><circle cx="50" cy="50" r="${RE}" fill="url(#${u}tw)"/>` +
    `<circle cx="50" cy="50" r="${RE - 1.4}" fill="none" stroke="${P.edge}" stroke-width=".5" stroke-dasharray="1 .55" opacity=".85"/>` +
    (cityArc ? raised(cityArc.svg) : '') +
    raised(`<path d="${stars}${diamonds}" fill="${P.word}"/>` + year) +
    centre(true) + codeEl('l') +
    `<circle cx="50" cy="50" r="${RO}" fill="url(#${u}lt)"/>`

  // under 96px: no words on the band, no thread texture
  const mid =
    `<circle cx="50.3" cy="51" r="${RO}" fill="#000" opacity=".4"/>` + edgeRing(false) +
    `<circle cx="50" cy="50" r="${RE}" fill="${P.band}"/>` +
    `<path d="${stars}" fill="${P.word}"/>` +
    centre(false) + codeEl('m')

  // 40px and under: the team's colour carries it. The edge, the band's colour filling the patch, the code in cream
  const small =
    `<circle cx="50" cy="50" r="49" fill="${P.edge}"/>` +
    `<circle cx="50" cy="50" r="43" fill="${P.band}"/>` +
    codeEl('s')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>${defs}</defs>` +
    `<style>.m,.s{display:none}@media (max-width:96px){.l{display:none}.m{display:inline}}@media (max-width:40px){.m{display:none}.s{display:inline}}</style>` +
    `<g class="l">${big}</g><g class="m">${mid}</g><g class="s">${small}</g></svg>`
}

export default draw
