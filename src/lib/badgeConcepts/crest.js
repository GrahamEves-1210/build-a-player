// Concept: modern pro-league crest (not wired into the game).
import { badgeLook } from '../teamBadge.js'
import { NFL_CHEST_PLACE } from '../teamPlace.js'
import { word } from '../artType.js'
import { lum, shade, mix, dist, readOn } from '../artColor.js'

const INK = '#07090c'
const OUT = 'M15 8H85L92 15L87 60L50 95L13 60L8 15Z'
const PIN = 'M18 14.5H82L85.5 18L82 52H18L14.5 18Z'
const BELT = 'M3 53H97L93 60L97 67H3L7 60Z'
const RIGHT = 'M50 -10H110V110H50Z'
let seq = 0

// lit left, shaded right: the whole crest is split down the centre like a struck medal
const dk = (c, k = 0.8) => (lum(c) < 0.02 ? mix(c, '#000', 0.4) : shade(c, k))

export function draw(team, { size = 100, place } = {}) {
  const t = String(team ?? '').toUpperCase().slice(0, 4)
  const look = badgeLook('nfl', t)
  const city = (place ?? NFL_CHEST_PLACE[t] ?? '').toUpperCase()
  const u = 'cr' + (++seq) + '_'
  const small = size <= 40
  const { f, r, i, l } = look
  let trim = dist(r, f) < 60 ? mix(f, '#ffffff', 0.55) : r
  // a near-black or navy rim lifted a touch, so the crest's edge still shows on a dark screen
  if (lum(trim) < 0.03) trim = mix(trim, '#ffffff', small ? 0.2 : 0.1)
  const fl = lum(f) < 0.02 ? mix(f, '#ffffff', 0.08) : f
  const W = small ? 6.5 : 5
  const half = inner => `<g clip-path="url(#${u}h)">${inner}</g>`
  const o = []
  o.push(`<defs><clipPath id="${u}c"><path d="${OUT}"/></clipPath><clipPath id="${u}lo"><rect x="0" y="66" width="100" height="40"/></clipPath><clipPath id="${u}h"><path d="${RIGHT}"/></clipPath></defs>`)
  o.push(`<path d="${OUT}" fill="${INK}" stroke="${INK}" stroke-width="${W + 4.4}" stroke-linejoin="miter"/>`)
  // the field, and the team's sleeve stripes as chevrons in the point
  const field = [`<rect width="100" height="100" fill="${fl}"/>`]
  if (!small) {
    const b = (look.b?.length ? look.b : [trim]).slice(0, 3)
    let a = 72
    field.push(`<g clip-path="url(#${u}lo)">`)
    for (const c of b) {
      field.push(`<path d="M-10 ${a - 57}L50 ${a}L110 ${a - 57}V${a - 53.4}L50 ${a + 3.6}L-10 ${a - 53.4}Z" fill="${dist(c, fl) < 50 ? trim : c}"/>`)
      a += 6
    }
    field.push('</g>')
  }
  o.push(`<g clip-path="url(#${u}c)">${field.join('')}<path d="${RIGHT}" fill="#000" opacity=".2"/>`)
  if (!small) o.push(`<path d="${PIN}" fill="none" stroke="${trim}" stroke-width=".9" opacity=".85"/>`)
  o.push('</g>')
  o.push(`<path d="${OUT}" fill="none" stroke="${INK}" stroke-width="${W + 2.4}" stroke-linejoin="miter"/>`)
  o.push(`<path d="${OUT}" fill="none" stroke="${trim}" stroke-width="${W}" stroke-linejoin="miter"/>`)
  o.push(half(`<path d="${OUT}" fill="none" stroke="#000" stroke-width="${W}" opacity=".18" stroke-linejoin="miter"/>`))
  // laces cut through the top of the rim
  if (!small) for (const x of [41.5, 47.2, 52.8, 58.5]) o.push(`<rect x="${x - 0.85}" y="5" width="1.7" height="6" fill="${INK}"/>`)
  const mono = (fill, extra = {}) => word('mono', t, 50, small ? 43 : 32.5, small ? 44 : 24, small ? 76 : 54, { fill, track: 5, bold: small ? 0.6 : 0.3, ...extra })
  if (small) {
    // small: no coloured outline (it muddies at 24px), only the keyline, and an ink that stands off the field
    const ink = readOn(fl, [i, '#ffffff'], 3)
    o.push(mono(ink, { line: lum(ink) < 0.15 ? '#ffffff' : INK, lw: lum(ink) < 0.15 ? 2.6 : 3.4, id: u + 'm' }))
  } else {
    o.push(mono(i, { line: l, lw: 2.4, line2: INK, lw2: 1.8, shadow: 0.45, id: u + 'm' }))
    o.push(half(mono('#000', { id: u + 'n', opacity: lum(i) > 0.5 ? 0.12 : 0.2 })))
    o.push(`<path d="${BELT}" fill="${INK}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="miter"/><path d="${BELT}" fill="${trim}"/>`)
    o.push(half(`<path d="${BELT}" fill="#000" opacity=".16"/>`))
    const ink = readOn(trim, [f, '#ffffff', INK], 3.2)
    o.push(`<path d="M9 55.2H91M9 64.8H91" stroke="${ink}" stroke-width=".55" opacity=".55"/>`)
    if (city) o.push(word('mono', city, 50, 60, 6.2, 64, { fill: ink, track: 9, id: u + 'p' }))
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${o.join('')}</svg>`
}
