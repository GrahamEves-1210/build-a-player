// Badge concept 5, "Game-day emblem" (not wired in): an original team emblem in the manner of a premium sports
// game's team badges. Never a team's mark: the team's colours, its code and its city only.
//
//   a heater shield, framed in the team's second colour with a dark line and a white inline, on a dark keyline
//   behind it a ring (the secondary frame): the second colour's rim, a dark band ticked like a field's hash marks
//   a football laid across the crown, laces up, in the team's own tones, as the crest
//   the shield and the ring cut into flat lit and shaded halves; yard lines and hash marks run into the foot
//   the code in heavy block caps (face, inline, keyline, hard block shadow), the city on a folded banner
// Three sizes: over 110px the whole emblem; 49–110 without the banner (its words can't be read); 48 or under a
// broader shield alone with the code filling it.
import { badgeLook } from '../teamBadge.js'
import { NFL_CHEST_PLACE } from '../teamPlace.js'
import { lum, dist, shade, mix, readOn, contrast } from '../artColor.js'
import { word } from '../artType.js'

const INK = '#0a0c0f'
let seq = 0

const SHIELD = 'M18 23L32 19.5L50 15L68 19.5L82 23V53C82 70 69 82 50 94C31 82 18 70 18 53Z'
// drawn small: a broader shield that holds the code big
const SHIELD_SM = 'M8 12L29 8L50 4L71 8L92 12V50C92 71 74 85 50 96C26 85 8 71 8 50Z'
const BALL = 'M31 15.5C36.5 8 43 5.5 50 5.5C57 5.5 63.5 8 69 15.5C63.5 23 57 25.5 50 25.5C43 25.5 36.5 23 31 15.5Z'
const RC = [50, 52]

const at = (k, cx = 50, cy = 52) => `transform="translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})"`
const isBlack = c => lum(c) < 0.012
const darkOf = c => (isBlack(c) ? mix(c, '#ffffff', 0.1) : shade(c, 0.78))
const cityOf = (team, p) => String(p ?? NFL_CHEST_PLACE[team] ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
const ring = r => `<circle cx="${RC[0]}" cy="${RC[1]}" r="${r}"`

export function draw(team, { size = 100, place } = {}) {
  const u = 'em' + (++seq).toString(36) + '_'
  const T = String(team ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
  const look = badgeLook('nfl', T)
  const small = size <= 48
  const SH = small ? SHIELD_SM : SHIELD
  const f = look.f
  // the accent: the second colour, unless it can't show against the field
  const acc = dist(look.r, f) < 60 ? (lum(f) > 0.45 ? shade(f, 0.45) : '#ffffff') : look.r
  const accD = shade(acc, 0.74)
  const fD = darkOf(f)
  const city = size > 110 ? cityOf(T, place) : ''
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}"><defs>` +
    `<clipPath id="${u}f"><path d="${SH}" ${at(0.84)}/></clipPath><clipPath id="${u}r"><path d="${SH}" ${at(0.955)}/></clipPath>` +
    `<clipPath id="${u}b"><path d="${BALL}"/></clipPath><clipPath id="${u}h"><rect x="50" y="0" width="50" height="100"/></clipPath></defs>`]

  // ── the ring behind: keyline, the second colour's rim, a dark line, the band and its hash marks ──
  if (!small) {
    const band = isBlack(f) ? mix(f, '#ffffff', 0.07) : shade(f, 0.55)
    const tk = lum(f) > 0.4 ? mix(band, '#000000', 0.35) : mix(band, '#ffffff', 0.3)
    let ticks = ''
    const N = size > 110 ? 60 : 30
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, r0 = i % 5 ? 39 : 36.4, r1 = 41.6
      ticks += `M${(RC[0] + r0 * Math.sin(a)).toFixed(2)} ${(RC[1] - r0 * Math.cos(a)).toFixed(2)}L${(RC[0] + r1 * Math.sin(a)).toFixed(2)} ${(RC[1] - r1 * Math.cos(a)).toFixed(2)}`
    }
    o.push(`${ring(47)} fill="${INK}"/>${ring(45.2)} fill="${acc}"/><g clip-path="url(#${u}h)">${ring(45.2)} fill="${accD}"/></g>`)
    o.push(`${ring(43)} fill="${INK}"/>${ring(42.2)} fill="${band}"/><g clip-path="url(#${u}h)">${ring(42.2)} fill="${shade(band, 0.8)}"/></g>`)
    // a dark rim (navy on a near-black screen) keeps a fine light line along its inner edge so the ring still reads
    if (lum(acc) < 0.04) o.push(`${ring(44.4)} fill="none" stroke="${mix(acc, '#ffffff', 0.4)}" stroke-width=".7"/>`)
    o.push(`<path d="${ticks}" stroke="${tk}" stroke-width="${size > 110 ? 0.9 : 1.3}"/>`)
  }

  // ── the shield: keyline, the second colour's frame in a lit and a shaded half, a dark line, white inline, field ──
  o.push(`<path d="${SH}" fill="${INK}" stroke="${INK}" stroke-width="${small ? 7 : 4.5}" stroke-linejoin="round"/>`)
  o.push(`<path d="${SH}" fill="${acc}" ${at(0.955)}/>`)
  o.push(`<rect x="50" y="0" width="50" height="100" fill="${accD}" clip-path="url(#${u}r)"/>`)
  o.push(`<path d="${SH}" fill="${INK}" ${at(0.9)}/>`)
  if (!small) o.push(`<path d="${SH}" fill="#ffffff" ${at(0.885)}/>`)
  o.push(`<path d="${SH}" fill="${f}" ${at(0.84)}/>`)
  o.push(`<g clip-path="url(#${u}f)"><rect x="50" y="0" width="100" height="100" fill="${fD}"/>`)
  if (size > 110) {
    // the yard lines and hash marks running into the foot
    const yl = lum(f) > 0.4 ? shade(f, 0.66) : mix(f, '#ffffff', isBlack(f) ? 0.22 : 0.2)
    let L = ''
    for (const y of [80, 86]) L += `<path d="M0 ${y}H100" stroke="${yl}" stroke-width="1"/>`
    for (let x = 34; x <= 66; x += 4) L += `<path d="M${x} 77.5V92" stroke="${yl}" stroke-width=".8" stroke-dasharray="1.4 4.6"/>`
    o.push(L)
  }
  if (!small) {
    // the crown's chevron, the accent under the top edge
    o.push(`<path d="M0 26.5L32 22L50 17.5L68 22L100 26.5V29.6L68 25.1L50 20.6L32 25.1L0 29.6Z" fill="${acc}"/>`)
  }
  o.push('</g>')

  // ── the ball across the crown, in the team's own tones, laces up ──
  if (!small) {
    const body = isBlack(f) ? mix(f, '#ffffff', 0.14) : lum(f) > 0.3 ? shade(f, 0.5) : shade(f, 0.82)
    const lace = lum(acc) > 0.5 ? acc : '#ffffff'
    o.push(`<path d="${BALL}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`)
    o.push(`<path d="${BALL}" fill="none" stroke="${acc}" stroke-width="2.2" stroke-linejoin="round"/>`)
    o.push(`<g clip-path="url(#${u}b)" ${at(0.94, 50, 15.5)}><rect x="0" y="0" width="100" height="15.5" fill="${mix(body, '#ffffff', 0.1)}"/><rect x="0" y="15.5" width="100" height="15" fill="${shade(body, 0.78)}"/>` +
      `<path d="M37 8.2Q39.6 15.5 37 22.8M63 8.2Q60.4 15.5 63 22.8" stroke="${acc}" stroke-width="2.1" fill="none"/>` +
      `<path d="M43 11.6H57" stroke="${lace}" stroke-width="1.5" stroke-linecap="round"/>` +
      `${[45.4, 48.47, 51.53, 54.6].map(x => `<path d="M${x} 9.6V13.6" stroke="${lace}" stroke-width="1.25" stroke-linecap="round"/>`).join('')}</g>`)
  }

  // ── the code: hard block shadow, dark keyline, inline, face ──
  const n = T.length
  const cy = small ? 50 : city ? 45.5 : 52
  const h = small ? (n >= 3 ? 36 : 44) : city ? (n >= 3 ? 23 : 28) : n >= 3 ? 28 : 33
  const mw = small ? 78 : city ? 54 : 58
  const light = lum(look.i) > 0.4
  const inl = light ? (contrast(acc, look.i) > 1.6 ? acc : INK) : '#ffffff'
  o.push(word('mono', T, small ? 51.4 : 51.8, cy + (small ? 2 : 2.4), h, mw, { fill: INK, line: INK, lw: small ? 9 : 7.4, track: 2, stretch: 1.12, id: u + 's' }))
  o.push(word('mono', T, 50, cy, h, mw, { fill: look.i, line: small ? (light ? null : '#ffffff') : inl, lw: small ? 4 : 3, line2: small && !light ? null : INK, lw2: small ? 5.5 : 3.2, track: 2, stretch: 1.12, id: u + 'm' }))

  // ── the city's banner across the lower field, its tails folded back ──
  if (city) {
    const by = 63.5, bh = 10
    const face = acc, back = shade(acc, 0.66), fold = shade(acc, 0.45)
    const ink = readOn(face, [INK, '#ffffff'], 4.5)
    o.push(`<path d="M5 ${by + 3.5}H20V${by + bh + 3.5}H5L9.5 ${by + 3.5 + bh / 2}Z" fill="${back}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`)
    o.push(`<path d="M95 ${by + 3.5}H80V${by + bh + 3.5}H95L90.5 ${by + 3.5 + bh / 2}Z" fill="${back}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`)
    o.push(`<path d="M15 ${by + bh}L20 ${by + bh + 3.5}V${by + bh}Z" fill="${fold}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`)
    o.push(`<path d="M85 ${by + bh}L80 ${by + bh + 3.5}V${by + bh}Z" fill="${fold}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`)
    o.push(`<rect x="15" y="${by}" width="70" height="${bh}" fill="${face}" stroke="${INK}" stroke-width="1.4"/>`)
    o.push(`<rect x="15.7" y="${by + bh - 2.6}" width="68.6" height="1.9" fill="${shade(face, 0.8)}"/>`)
    o.push(word('mono', city, 50, by + bh / 2 - 0.3, 6, 62, { fill: ink, bold: 0.6, track: city.length > 10 ? 3 : 6, id: u + 'p' }))
  }
  return o.join('') + '</svg>'
}
