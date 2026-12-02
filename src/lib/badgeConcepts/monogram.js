// Badge concept 4: the geometric monogram (not wired into the game). One construction rule for every team, "the cut":
//   - letters are one monoline stroke on a 10-unit cap height; where a letter would curve, its top-left and
//     bottom-right corners are cut at 45° and the other two stay square, so every bowl leans the same way (a D keeps
//     a square top-left, so it never reads as an O); terminals end flat, each letter clipped to its own box
//   - the container is the same cut at badge scale: a square with its top-left and bottom-right corners taken off
//   - one accent, the team's second colour: a band parallel to the top-left cut and, with a place, a rule under the
//     monogram over the city, set in the same alphabet at a hairline weight
// Flat: field, letters, accent. At 40px or under the city drops out, the stroke gets heavier and the letters grow.
import { badgeLook } from '../teamBadge.js'
import { lum, contrast, dist, mix } from '../artColor.js'

const f1 = n => (Math.round(n * 100) / 100).toString()
const C = 2.3 // the cut, in cap-height units (cap height 10)

// centre-line skeletons: (w) => path, y down, 0 = cap line, 10 = baseline. Strokes run X past the box wherever a
// terminal should be cut flat by it (each letter is clipped to its box), so a V lands on a flat foot and a K's
// arms end square on the cap line and the baseline.
const X = 3
const P = (x, y) => `${f1(x)} ${f1(y)}`
// a point pushed X further along the line from b through a
const ext = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by, n = Math.hypot(dx, dy); return P(ax + (dx / n) * X, ay + (dy / n) * X) }
const L = {
  A: w => `M0 ${10 + X}V${C}L${C} 0H${w}V${10 + X}M0 6H${w}`,
  B: w => `M0 ${10 + X}V0H${w - 0.6}V5H${-X}M0 5H${w}V${10 - C}L${w - C} 10H${-X}`,
  C: w => `M${w + X} 0H${C}L0 ${C}V10H${w + X}`,
  D: w => `M0 ${10 + X}V0H${w}V${10 - C}L${w - C} 10H${-X}`,
  E: w => `M${w + X} 0H0V10H${w + X}M0 5H${w - 0.8}`,
  F: w => `M${w + X} 0H0V${10 + X}M0 5H${w - 0.8}`,
  G: w => `M${w + X} 0H${C}L0 ${C}V10H${w - C}L${w} ${10 - C}V5.2H${w / 2}`,
  H: w => `M0 ${-X}V${10 + X}M${w} ${-X}V${10 + X}M0 5H${w}`,
  I: () => `M0 ${-X}V${10 + X}`,
  J: w => `M${w} ${-X}V${10 - C}L${w - C} 10H0V6.5`,
  K: w => `M0 ${-X}V${10 + X}M${ext(w, 0, w - 5, 5)}L${w - 5} 5L${ext(w, 10, w - 5, 5)}M0 5H${w - 5}`,
  L: w => `M0 ${-X}V10H${w + X}`,
  M: w => `M0 ${10 + X}V0L${w / 2} 6L${w} 0V${10 + X}`,
  N: w => `M0 ${10 + X}V0L${w} 10V${-X}`,
  O: w => `M${C} 0H${w}V${10 - C}L${w - C} 10H0V${C}Z`,
  P: w => `M0 ${10 + X}V0H${w}V3.6L${w - 1.8} 5.4H0`,
  Q: w => `M${C} 0H${w}V${10 - C}L${w - C} 10H0V${C}ZM${w - 3} 7L${w + X} ${10 + X}`,
  R: w => `M0 ${10 + X}V0H${w}V3.6L${w - 1.8} 5.4H0M${w - 4.4} 5.4L${ext(w, 10, w - 4.4, 5.4)}`,
  S: w => `M${w + X} 0H${C}L0 ${C}V5H${w}V${10 - C}L${w - C} 10H${-X}`,
  T: w => `M${-X} 0H${w + X}M${w / 2} 0V${10 + X}`,
  U: w => `M0 ${-X}V10H${w - C}L${w} ${10 - C}V${-X}`,
  V: w => `M${ext(0, 0, w / 2, 10)}L${w / 2} 10L${ext(w, 0, w / 2, 10)}`,
  W: w => `M${ext(0, 0, w * 0.25, 10)}L${w * 0.25} 10L${w / 2} 3.4L${w * 0.75} 10L${ext(w, 0, w * 0.75, 10)}`,
  X: w => `M${ext(0, 0, w, 10)}L${ext(w, 10, 0, 0)}M${ext(w, 0, 0, 10)}L${ext(0, 10, w, 0)}`,
  Y: w => `M${ext(0, 0, w / 2, 5.4)}L${w / 2} 5.4L${ext(w, 0, w / 2, 5.4)}M${w / 2} 5.4V${10 + X}`,
  Z: w => `M${-X} 0H${w}L0 10H${w + X}`,
}
const WIDE = { M: 7.4, W: 8.6, I: 0, U: 6.2 }
// optical side bearings, in cap-height units: open sides sit tighter (L's right, T's and V's both)
const SIDE = { L: [0, -0.9], T: [-0.7, -0.7], V: [-0.5, -0.5], Y: [-0.5, -0.5], A: [-0.2, -0.2], J: [-0.5, 0], W: [-0.3, -0.3], X: [-0.3, -0.3] }

// the container: a square with its top-left and bottom-right corners cut
const cutBox = (x, y, w, h, c, tl = c) => `M${f1(x + tl)} ${f1(y)}H${f1(x + w)}V${f1(y + h - c)}L${f1(x + w - c)} ${f1(y + h)}H${f1(x)}V${f1(y + tl)}Z`

// set a word in the alphabet: glyph positions in cap-height units, and its width
function layout(text, s, base, track) {
  const glyphs = []
  let x = 0
  text.split('').forEach((ch, n) => {
    if (ch === ' ') { x += base * 0.7; return }
    const w = WIDE[ch] ?? base
    const [lb, rb] = SIDE[ch] ?? [0, 0]
    if (n) x += lb
    glyphs.push({ ch, w, x: x + s / 2 })
    x += w + s + track + rb
  })
  const last = glyphs[glyphs.length - 1]
  return { glyphs, w: last ? last.x + last.w + s / 2 : 0 }
}

// draw a set word: each letter clipped to its own box, so terminals end flat on the cap line, baseline or side
function ink(set, s, col, id, defs, knock = '') {
  return set.glyphs.map((g, n) => {
    const d = (L[g.ch] ?? L.O)(g.w)
    const tr = `translate(${f1(g.x)} ${f1(s / 2)})`
    const sp = (c, sw) => `<path d="${d}" transform="${tr}" fill="none" stroke="${c}" stroke-width="${f1(sw)}" stroke-linejoin="miter" stroke-miterlimit="10"/>`
    defs.push(`<clipPath id="${id}${n}"><rect x="${f1(g.x - s / 2)}" y="0" width="${f1(g.w + s)}" height="${f1(10 + s)}"/></clipPath>`)
    let out = ''
    if (knock && n > 0) {
      // the interlock: this letter cut out of the one behind it by a gap in the field colour
      const gp = s * 0.62
      defs.push(`<clipPath id="${id}k${n}"><rect x="${f1(g.x - s / 2 - gp)}" y="${f1(-gp)}" width="${f1(g.w + s + gp * 2)}" height="${f1(10 + s + gp * 2)}"/></clipPath>`)
      out += `<g clip-path="url(#${id}k${n})">${sp(knock, s + gp * 2)}</g>`
    }
    return out + `<g clip-path="url(#${id}${n})">${sp(col, s)}</g>`
  }).join('')
}

const placeText = p => String(p ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim()

let uid = 0
export function draw(team = '', { size = 200, place = '' } = {}) {
  const look = badgeLook('nfl', team)
  const small = size <= 40
  const code = String(team).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || '?'
  const id = `mg${(uid++).toString(36)}`

  // colours: the field, the letters (the team's letter colour), one accent
  const field = look.f
  const inkC = contrast(look.i, field) >= 2.4 ? look.i : contrast('#ffffff', field) >= 3 ? '#ffffff' : '#101418'
  const acc = [look.r, look.l, ...(look.b ?? [])].find(c => c && dist(c, field) > 90 && dist(c, inkC) > 60) ?? inkC
  const dark = lum(field) < 0.03

  // the monogram: letters set tight, a little over half a stroke apart (two letters a touch wider, to hold the square)
  const two = code.length === 2
  const s = small ? 2.8 : 2.2
  const mono = layout(code, s, two ? 6.8 : 5.7, s * (small ? 0.5 : 0.62))
  const totalH = 10 + s
  const city = !small && size >= 100 ? placeText(place) : ''

  const box = small ? { x: 2, y: 2, w: 96, h: 96, c: 20 } : { x: 8, y: 8, w: 84, h: 84, c: 19 }
  const k = Math.min((small ? 82 : 58) / mono.w, (small ? 58 : city ? 30 : 36) / totalH)
  // with a place, the lockup (monogram, rule, city) is centred as one block, a touch below the middle to clear the band
  const ox = 50 - (mono.w * k) / 2, oy = 50 - (totalH * k) / 2 - (city ? 5.5 : 0) + (small ? 0 : 2.5)

  const defs = []
  const marks = ink(mono, s, inkC, `${id}m`, defs)

  // the accent: one band parallel to the container's top-left cut, and with a place, a rule under the monogram
  // (its right end cut on the same 45°) over the city set in the same alphabet at a hairline weight
  const band = (o, t) => { const c = box.c; return `M${f1(box.x)} ${f1(box.y + c + o)}L${f1(box.x + c + o)} ${f1(box.y)}H${f1(box.x + c + o + t)}L${f1(box.x)} ${f1(box.y + c + o + t)}Z` }
  const accent = `<path d="${small ? band(5, 6) : band(5, 4.5)}" fill="${acc}"/>`
  let under = ''
  if (city) {
    const ry = oy + totalH * k + 4.5, rh = 1.8, rw = mono.w * k
    under += `<path d="M${f1(ox)} ${f1(ry)}H${f1(ox + rw)}L${f1(ox + rw - rh)} ${f1(ry + rh)}H${f1(ox)}Z" fill="${acc}"/>`
    const cs = 1.7
    const set = layout(city, cs, 5.6, cs * 1.6)
    const ck = Math.min(5.2 / (10 + cs), rw / set.w)
    const cx = 50 - (set.w * ck) / 2, cy = ry + rh + 4
    under += `<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(ck)})">${ink(set, cs, inkC, `${id}p`, defs)}</g>`
  }
  const shape = cutBox(box.x, box.y, box.w, box.h, box.c)
  // a field that would sink into a dark screen keeps a hairline a shade lighter than itself
  const keyline = dark ? `<path d="${shape}" fill="none" stroke="${mix(field, '#ffffff', 0.16)}" stroke-width="${small ? 2.4 : 1}"/>` : ''

  const body = `<defs>${defs.join('')}<clipPath id="${id}f"><path d="${shape}"/></clipPath></defs>`
    + `<path d="${shape}" fill="${field}"/><g clip-path="url(#${id}f)">${accent}</g>${keyline}`
    + `<g transform="translate(${f1(ox)} ${f1(oy)}) scale(${f1(k)})">${marks}</g>${under}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${body}</svg>`
}

export default draw
