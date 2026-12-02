// Concept: HELMET EMBLEM (not wired into the game). A 3/4 football helmet as the team mark: the shell in the team colour lit from the
// upper front in flat planes, a tapered centre stripe system from the uniform stripes, the trim-colour facemask, the
// team code set on the shell. draw(team, { size, place }) returns a 100 x 100 SVG; place true (or a string) adds the city lockup.
import { badgeLook } from '../teamBadge.js'
import { NFL_CHEST_PLACE } from '../teamPlace.js'
import { word } from '../artType.js'
import { lum, shade, mix } from '../artColor.js'

let seq = 0
const f1 = n => (Math.round(n * 10) / 10).toString()

const SHELL = 'M17 67C9 57 8 38 17 26C27 12 50 6 67 11C78 14 86 24 87.5 35L88 39.5C84 40.5 78 41 74 42.5C69 45 67 50 68 56C69 62 72 67 76 71L76.5 74.5C72 79 64 80.5 58 79.5C53 78.5 50 75 48 71.5C44 67 36 66 28 68C23 69.5 19.5 69.5 17 67Z'
// the face opening's edge, brow lip to the jaw
const EDGE = 'M88 39.5C84 40.5 78 41 74 42.5C69 45 67 50 68 56C69 62 72 67 76 71L76.5 74.5'

// a path (absolute M L C only) moved by dx dy
const move = (d, dx, dy) => { let k = 0; return d.replace(/-?\d*\.?\d+/g, v => f1(+v + (k++ % 2 ? dy : dx))) }

// a polybezier centre line sampled into points
function sample(segs, n = 24) {
  const pts = []
  segs.forEach((s, k) => {
    for (let i = k ? 1 : 0; i <= n; i++) {
      const t = i / n, m = 1 - t
      pts.push([0, 1].map(j => m * m * m * s[0][j] + 3 * m * m * t * s[1][j] + 3 * m * t * t * s[2][j] + t * t * t * s[3][j]))
    }
  })
  return pts
}
// a band along the line between offsets a(t) and b(t) (t 0..1 along it), as a closed path
function band(pts, a, b) {
  const N = pts.length, L = [], R = []
  for (let i = 0; i < N; i++) {
    const p = pts[i], q = pts[Math.min(N - 1, i + 1)], o = pts[Math.max(0, i - 1)]
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d
    const nx = -dy, ny = dx, t = i / (N - 1)
    L.push([p[0] + nx * a(t), p[1] + ny * a(t)]); R.push([p[0] + nx * b(t), p[1] + ny * b(t)])
  }
  return 'M' + L.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'L' + R.reverse().map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z'
}

// the crown's centre line, back of the neck to the brow
const CROWN = sample([[[21, 72], [11, 52], [16, 26], [40, 14]], [[40, 14], [58, 9.5], [78, 18], [84.6, 39.5]]])
// the shade: the back and the foot of the shell, turned from the light at the upper front
const SHADE = 'M0 0H22C12 30 18 50 40 58C52 62 64 60 72 54L100 50V100H0Z'

export function draw(team, { size = 200, place } = {}) {
  const t = String(team ?? '').toUpperCase()
  const L = badgeLook('nfl', t)
  const u = 'hm' + (++seq).toString(36)
  const small = size <= 40
  const f = L.f
  const dark = lum(f) < 0.03
  // the mask in the trim colour, lifted when it would sink into a dark screen (a navy mask)
  const mask = lum(L.r) < 0.04 ? mix(L.r, '#ffffff', 0.22) : L.r
  const city = place === true ? NFL_CHEST_PLACE[t] : (place || '')
  const showPlace = !small && city
  const ink = '#07090c'
  const out = []
  out.push(`<defs><clipPath id="${u}c"><path d="${SHELL}"/></clipPath></defs>`)
  // keyline, then the shell lit from the upper front: a lit band along the crown, two steps of shade at the back and foot
  out.push(`<path d="${SHELL}" fill="${ink}" stroke="${ink}" stroke-width="3.4" stroke-linejoin="round"/>`)
  out.push(`<path d="${SHELL}" fill="${f}"/>`)
  out.push(`<g clip-path="url(#${u}c)">`)
  out.push(`<path d="${SHELL}${move(SHELL, 0.4, 2.4)}" fill-rule="evenodd" fill="${mix(f, '#ffffff', dark ? 0.18 : 0.22)}"/>`)
  out.push(`<path d="${SHADE}" fill="${shade(f, dark ? 0.62 : 0.8)}"/>`)
  out.push(`<path d="${SHELL}${move(SHELL, 0, -2)}" fill-rule="evenodd" fill="${dark ? mix(f, '#ffffff', 0.2) : shade(f, 0.66)}"/>`)
  // stripes, wider at the brow (nearer)
  const b = L.b || [L.r]
  const w0 = 2.6, w1 = 5.6
  const W = x => w0 + (w1 - w0) * x
  if (b.length >= 3) {
    out.push(`<path d="${band(CROWN, x => -W(x), x => W(x))}" fill="${b[0]}"/>`)
    out.push(`<path d="${band(CROWN, x => -W(x) * 0.4, x => W(x) * 0.4)}" fill="${b[1]}"/>`)
  } else if (b.length === 2) {
    out.push(`<path d="${band(CROWN, x => -W(x) * 0.75, x => W(x) * 0.75)}" fill="${b[0]}"/>`)
    out.push(`<path d="${band(CROWN, x => W(x) * 0.75 + 0.9, x => W(x) * 0.75 + 2)}" fill="${b[1]}"/><path d="${band(CROWN, x => -W(x) * 0.75 - 2, x => -W(x) * 0.75 - 0.9)}" fill="${b[1]}"/>`)
  } else out.push(`<path d="${band(CROWN, x => -W(x) * 0.7, x => W(x) * 0.7)}" fill="${b[0]}"/>`)
  // the stripe falls into the same shade as the shell at the back
  out.push(`<path d="${SHADE}" fill="#000" opacity=".2"/>`)
  // specular: one hard sliver on the crown, toward the front
  out.push(`<path d="M50 11.5C60 10 70 12 77 17C70 14.5 60 13.2 50 13.6Z" fill="#ffffff" opacity="${dark ? 0.4 : 0.5}"/>`)
  // the jaw flap's seam
  out.push(`<path d="M48 71.5C52 66 58 62 68 59" fill="none" stroke="${shade(f, dark ? 0.4 : 0.6)}" stroke-width="1"/>`)
  out.push('</g>')
  // the face opening: the pads inside, the shell's edge rolled
  out.push(`<path d="${EDGE}L86 77C92 66 93 52 90 41Z" fill="#0c0f13"/>`)
  out.push(`<path d="${EDGE}" fill="none" stroke="${shade(f, dark ? 0.6 : 0.55)}" stroke-width="1.6" stroke-linecap="round"/>`)
  // ear hole
  out.push(`<circle cx="57" cy="60.5" r="3.4" fill="${shade(f, 0.45)}"/><circle cx="57" cy="60.5" r="1.9" fill="${ink}"/>`)
  // the code on the shell's side, set on its curve
  out.push(`<g transform="translate(41 44) rotate(-3) skewX(-8) translate(-41 -44)">` + word('mono', t, 41, 44, small ? 19 : 13.5, small ? 36 : 30, { fill: L.i, line: L.l, lw: small ? 5 : 4, line2: '#07090c', lw2: 1.6, bold: small ? 3 : 1, track: 4, id: u + 'w' }) + '</g>')
  // the facemask: chin cup and strap behind, then the bars (ink, colour, a lit top edge, a shaded underside)
  const bars = 'M76 41.5C82 40.8 87.5 42 90.5 45C93.5 50 95.5 56 95.3 61C95 67 91 73.5 84 77.5C79 79 75 76.5 72.5 72M76 41.5C72 50 70.5 62 72.5 72M71.5 53C78 51.8 86 53 93.8 55.2M71.6 63.6C78 63.2 87 64.2 94.6 66.4'
  const inner = 'M88 44.5C91 50 92.2 56 92 61C91.6 67 88.6 73 83.5 77.2'
  out.push(`<path d="${inner}" fill="none" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/><path d="${inner}" fill="none" stroke="${shade(mask, 0.6)}" stroke-width="2" stroke-linecap="round"/>`)
  out.push(`<path d="${bars}" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>`)
  out.push(`<path d="${bars}" fill="none" stroke="${mask}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`)
  out.push(`<path d="${move(bars, 0.35, 0.55)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.2" stroke-linecap="round"/>`)
  out.push(`<path d="M77 40.9C82.5 40.3 87.3 41.4 90 44M72.5 52.4C79 51.3 86 52.4 93 54.5M72.6 63C79 62.7 87 63.6 93.6 65.6" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width=".6" stroke-linecap="round"/>`)
  // the clips that hold it to the shell
  out.push(`<rect x="73.6" y="39.4" width="5" height="3.8" rx="1.2" fill="${ink}"/><rect x="74.2" y="39.9" width="3.8" height="2.6" rx=".8" fill="#3a4149"/><rect x="69.6" y="70.6" width="5" height="3.8" rx="1.2" fill="${ink}"/><rect x="70.2" y="71.1" width="3.8" height="2.6" rx=".8" fill="#3a4149"/>`)
  const k = small ? 1.2 : 1
  let body = `<g transform="translate(50 45) rotate(-7) scale(${k}) translate(-50 -45)${showPlace ? ' translate(0 -2)' : (small ? ' translate(-4 6)' : ' translate(-1 5)')}">${out.join('')}</g>`
  if (showPlace) {
    // the lockup: the city under the helmet, the helmet's stripe repeated as a short rule beneath it
    body += word('mono', city, 50, 88.5, 6.5, 80, { fill: '#e8ecef', track: 8, id: u + 'p' })
    const sb = b.length >= 3 ? [b[0], b[1], b[0]] : b.length === 2 ? [b[1], b[0], b[1]] : [b[0]]
    const hgt = sb.length > 1 ? [0.7, 1.2, 0.7] : [1.6]
    let y = 94.4
    sb.forEach((c, i) => { body += `<rect x="43" y="${f1(y)}" width="14" height="${hgt[i]}" fill="${c}"/>`; y += hgt[i] })
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${body}</svg>`
}
