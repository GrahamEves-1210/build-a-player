// Two trial styles for the app's jersey icons (lib/jerseyArt.js and lib/jerseyArtClassic.js draw them in place of
// their own jersey when one is picked). Home kits only, driven by the trim specs: the NFL's from lib/nflKit.js, the
// NBA's home whites from lib/bucketKit.js (the basketball figure's spec, reused as is).
//   'a' faithful trim: each team's own home trim, flat and simplified (sleeve stripes, shoulder stripes, collar
//       bands, side panels, number and its outlines; an NBA tank's collar, armhole bands, side stripes, pinstripes)
//   'b' bold simple: built to read at ~40px: the body colour, one chunky trim element (a sleeve band or the
//       collar/armhole binding), a big number with one outline
// Stylized, never a replica: no logos, no wordmarks, no fabric, no light and shade beyond a flat neck opening and a
// soft edge so a dark kit stands off a dark tile and a white one off a white card. No black lines unless the team's
// real home uniform has black trim.
//
// Everything is drawn in a 200 x 200 box, the jersey filling it the way the classic art's does.
import { word } from './artType.js'
import { NFL_ICON_KITS, nflIconKit } from './nflKit.js'
import { bucketKit, BUCKET_KITS } from './bucketKit.js'

const hex = c => {
  let s = String(c || '').trim().replace('#', '')
  if (s.length === 3) s = s.split('').map(x => x + x).join('')
  return /^[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : null
}
const rgb = c => { const h = hex(c); return h ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [128, 128, 128] }
const lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)) }
const f1 = n => (Math.round(n * 10) / 10).toString()

// ── The style switch ────────────────────────────────────────────────────────────────────────────────────────────
// Default: the current art (0). On the dev server only, ?jersey=a / ?jersey=b picks a trial style, remembered in
// localStorage 'bap-jersey-style'; ?jersey=0 goes back. Never on in a build.
const KEY = 'bap-jersey-style'
let cached
export function jerseyStyle() {
  if (cached !== undefined) return cached
  cached = 0
  if (!import.meta.env?.DEV || typeof window === 'undefined') return cached
  try {
    const q = new URLSearchParams(window.location.search).get('jersey')
    const v = q != null ? q.toLowerCase() : localStorage.getItem(KEY)
    if (q != null) { if (v === 'a' || v === 'b') localStorage.setItem(KEY, v); else localStorage.removeItem(KEY) }
    if (v === 'a' || v === 'b') cached = v
  } catch {}
  return cached
}
// which leagues the trial styles cover (the rest keep the current art)
export const iconCovers = league => league === 'nfl' || league === 'nba'

// ── Cuts ────────────────────────────────────────────────────────────────────────────────────────────────────────
// a football jersey over pads, head on (the classic art's cut, so it fills a slot the way the cards expect)
const TEE = {
  body: 'M74 16L42 26Q24 34 15 56L2 94L31 105L45 79L46 190Q100 198 154 190L155 79L169 105L198 94L185 56Q176 34 158 26L126 16Q100 7 74 16Z',
  sleeves: ['M42 26Q24 34 15 56L2 94L31 105L45 79Q46 50 54 22Z', 'M158 26Q176 34 185 56L198 94L169 105L155 79Q154 50 146 22Z'],
  cuffs: [[[2, 94], [31, 105]], [[198, 94], [169, 105]]],   // (each listed from its outer edge)
  // the outer edge from the collar over the shoulder and down the sleeve: a shoulder stripe runs along it
  caps: ['M76 10L74 16L42 26Q24 34 15 56L2 94L-2 106', 'M124 10L126 16L158 26Q176 34 185 56L198 94L202 106'],
  sides: ['M45 79L46 200', 'M155 79L154 200'],
  hole: 'M74 16Q100 8 126 16L100 47Z',
  neck: 'M68 8L100 47L132 8',
  back: 'M77 15Q100 8 123 15',
  num: [100, 122, 58, 96],
}
// a basketball tank: the neck a V or a crew
const tankNeck = crew => (crew ? 'Q100 50 126 12' : 'L100 60L126 12')
const TANK = crew => ({
  body: `M74 12${tankNeck(crew)}L146 10Q146 60 168 86L166 192Q100 199 34 192L32 86Q54 60 54 10Z`,
  hole: `M74 12${tankNeck(crew)}Q100 3 74 12Z`,
  neck: crew ? 'M70 4L74 12Q100 50 126 12L130 4' : 'M68 4L74 12L100 60L126 12L132 4',
  arms: ['M54 0L54 10Q54 60 32 86L22 94', 'M146 0L146 10Q146 60 168 86L178 94'],
  sides: ['M32 86L34 200', 'M168 86L166 200'],
  back: 'M76 11Q100 4 124 11',
  num: [100, 130, 60, 98],
})

// Bands along an edge: list [[colour, width], ...] from the edge inward ('gap' = the body colour), each a stroke of
// twice its outer distance laid widest first, so each shows as a ring of its own width. Clipped by the caller.
function rings(edge, list, body, k = 1, cap = 'butt') {
  if (!list?.length) return ''
  let at = 0
  const segs = list.map(([c, w]) => { at += w * k; return [c === 'gap' || !c ? body : c, at] })
  return segs.reverse().map(([c, b]) => `<path d="${edge}" fill="none" stroke="${c}" stroke-width="${f1(2 * b)}" stroke-linejoin="round" stroke-linecap="${cap}"/>`).join('')
}

// Bands across a sleeve, parallel to its cuff [[outer x, y], [inner x, y]]: o up the sleeve from the cuff
function across(cuff, o0, list, body, k, bow = 1.5) {
  const [[ax, ay], [bx, by]] = cuff
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy)
  const ux = dx / len, uy = dy / len
  // up the sleeve: the normal that points away from the hem
  let nx = uy, ny = -ux
  if (ny > 0) { nx = -nx; ny = -ny }
  const p = (t, o) => `${f1(ax + ux * t + nx * o)} ${f1(ay + uy * t + ny * o)}`
  let s = o0 * k, out = ''
  for (const [c, w0] of list) {
    const w = w0 * k
    if (c !== 'gap') out += `<path d="M${p(-14, s)}Q${p(len / 2, s - bow)} ${p(len + 14, s)}L${p(len + 14, s + w)}Q${p(len / 2, s + w - bow)} ${p(-14, s + w)}Z" fill="${c ?? body}"/>`
    s += w
  }
  return { out, p, len }
}

// The Bengals' sleeves, simplified: three flat tapered bars reaching in from the outer edge (not the tiger mark)
function slashes(cuff, col, k) {
  const { p, len } = across(cuff, 0, [], '', k)
  return [[12, 6], [26, 6], [40, 5.5]].map(([o, w]) => {
    o *= k; w *= k
    return `<path d="M${p(-10, o - w / 2)}L${p(len * 0.72, o + 3 * k)}L${p(-10, o + w / 2)}Z" fill="${col}"/>`
  }).join('')
}

// ── Specs → what gets drawn ────────────────────────────────────────────────────────────────────────────────────
// A normalised kit: { cut: 'tee'|'tank', crew, body, num: [fill, line?, line2?], collar, arm, side, sleeve, cap,
//   pin, edgeTone }. Style B turns a spec into its bold version.
const GREY = { body: '#5d6573', num: ['#ffffff'], collar: [['#c4cad3', 4]], sleeve: null }

function nflKitFor(team, colors) {
  const s = NFL_ICON_KITS[team] ?? (colors?.[0] ? nflIconKit(colors[0], colors[1]) : null)
  return s ? { cut: 'tee', ...s } : { cut: 'tee', ...GREY }
}
function nbaKitFor(team, colors) {
  if (!BUCKET_KITS[team] && !colors?.[0]) return { cut: 'tank', crew: false, ...GREY, arm: [['#c4cad3', 4]] }
  const s = bucketKit(team, colors?.[0], colors?.[1])
  return { cut: 'tank', crew: s.neck === 'crew', body: '#FFFFFF', num: s.num, collar: s.collar, arm: s.arm ?? s.collar, side: s.side, pin: s.pin, main: s.main, accent: s.accent }
}

function bold(k) {
  const num = [k.num[0], k.num[1] ?? (contrast(k.num[0], k.body) < 2 ? mix(k.body, '#000', 0.5) : null)]
  if (k.cut === 'tank') {
    const m = k.main ?? k.collar?.[0]?.[0] ?? '#5d6573'
    // one element: a thick binding round the neck and both armholes in the team's main colour
    return { ...k, num, collar: [[m, 11]], arm: [[m, 11]], side: null, pin: null }
  }
  // the NFL: a wide sleeve band in the trim colour when the team wears sleeve or shoulder trim, else a thick collar
  const t = k.bold ?? {}
  const col = t.col ?? k.num[1] ?? k.num[0]
  if (t.where === 'collar') return { ...k, num, collar: [[col, 12]], sleeve: null, cap: null, side: null }
  return { ...k, num, collar: [[col, 6]], sleeve: { kind: 'stripes', at: 0, bands: [[col, 24]] }, cap: null, side: null }
}

// ── The drawing ─────────────────────────────────────────────────────────────────────────────────────────────────
// league 'nfl' | 'nba'; style 'a' | 'b'; u a unique id prefix; small: drawn 44px or under (a bigger number, the
// thinnest pipes thickened). nb: also draw the small-size number under class "nb" (the classic art swaps it in by
// media query), the normal one under "nm".
export function jerseyIcon({ league, team, colors, number, style = 'a', u, small = false, nb = false }) {
  let k = league === 'nba' ? nbaKitFor(team, colors) : nflKitFor(team, colors)
  if (style === 'b') k = bold(k)
  const tank = k.cut === 'tank'
  const S = tank ? TANK(k.crew) : TEE
  const body = k.body
  const L = lum(body), pale = L > 0.6, dark = L < 0.05
  // the thinnest pipes are thickened when the jersey is drawn small, so they still show
  // (a tank's bindings are its whole trim: drawn a third wider than the spec, as the figure's style A does)
  const sk = w => (small || nb ? Math.max(w, 2.6) : w) * (tank && style === 'a' ? 1.35 : 1)
  const kk = list => list?.map(([c, w]) => [c, sk(w)])
  const out = [`<defs><clipPath id="${u}b"><path d="${S.body}"/></clipPath>` +
    (S.sleeves ?? []).map((d, i) => `<clipPath id="${u}s${i}"><path d="${d}"/></clipPath>`).join('') + '</defs>']
  // a soft edge: a white kit gets a light grey rim (it sits on white cards), a dark one a lift of its own colour
  const rim = pale ? '#b4bac1' : dark ? mix(body, '#ffffff', 0.3) : mix(body, '#000000', 0.25)
  // (a tank's neck opening sits behind it: its V or crew is cut out of the body)
  // the inside of the back, seen through the neck: a white kit's a soft grey, never a dark hole
  const holeFill = mix(body, '#000', pale ? 0.2 : 0.55)
  if (tank) out.push(`<path d="${S.hole}" fill="${holeFill}" stroke="${rim}" stroke-width="${small ? 5 : 3}" stroke-linejoin="round"/>`)
  out.push(`<path d="${S.body}" fill="${body}" stroke="${rim}" stroke-width="${small ? 5 : 3}" stroke-linejoin="round"/>`)
  out.push(`<path d="${S.body}" fill="${body}"/>`)
  out.push(`<g clip-path="url(#${u}b)">`)
  // pinstripes (Hornets, Magic)
  if (k.pin) { let p = ''; for (let x = 14; x < 200; x += 12) p += `<rect x="${x}" y="0" width="1.4" height="200" fill="${k.pin}" opacity=".7"/>`; out.push(p) }
  // side panels / stripes, from the side seam inward
  if (k.side) S.sides.forEach(d => out.push(rings(d, kk(k.side), body)))
  // the sleeves: a shade off the chest so the shape reads, then their trim
  ;(S.sleeves ?? []).forEach((d, i) => {
    let t = `<path d="${d}" fill="#000" opacity="${pale ? 0.04 : 0.07}"/>`
    const sl = k.sleeve
    if (sl?.kind === 'stripes') t += across(S.cuffs[i], sl.at ?? 5, kk(sl.bands), body, 1).out
    if (sl?.kind === 'loops') t += across(S.cuffs[i], 31, kk(sl.bands), body, 1, 4).out
    if (sl?.kind === 'slashes') t += slashes(S.cuffs[i], sl.col, 1)
    out.push(`<g clip-path="url(#${u}s${i})">${t}</g>`)
  })
  // a stripe over the shoulder and down the outer sleeve (Panthers, Rams, Chargers, Patriots, Broncos)
  if (k.cap) (S.caps ?? []).forEach(d => out.push(rings(d, kk(k.cap), body)))
  // the number: flat, its outlines in the team's own colours
  const n = String(number ?? '').slice(0, 2)
  const num = (cls, big) => {
    if (!n) return ''
    const [nx, ny, nh, nw] = S.num
    const [fill, line, line2] = k.num
    const lw = line ? (big ? 3.4 : 3.6) : 0, lw2 = line2 ? (big ? 2.4 : 3) : 0
    const w = word('num', n, nx, ny + (big ? 6 : 0), big ? nh * 1.3 : nh, big ? nw * 1.2 : nw,
      { fill, bold: big ? 1.4 : 1.6, line: line ?? null, lw, line2: line2 ?? null, lw2, track: 4, id: u + (big ? 'N' : 'n') })
    return cls ? `<g class="${cls}"${cls === 'nb' ? ' display="none"' : ''}>${w}</g>` : w
  }
  if (nb && style !== 'b') out.push(num('nm', false), num('nb', true))
  else out.push(num('', small || style === 'b'))
  // armholes (a tank)
  if (S.arms) S.arms.forEach(d => out.push(rings(d, kk(k.arm ?? k.collar), body)))
  // the neck: the collar bands along its edge, then the opening and the back collar over their inner half
  // (a collar in the body's own colour is its rib knit: a shade deeper, so the neck still reads as a collar)
  const collar = (k.collar ?? [[body, 3]]).map(([c, w]) => [hex(c) === hex(body) ? mix(body, '#000', 0.16) : c, w])
  out.push(rings(S.neck, kk(collar), body, 1, 'square'))
  if (!tank) out.push(`<path d="${S.hole}" fill="${holeFill}"/>`)
  else out.push('</g><g>')
  out.push(`<path d="${S.back}" fill="none" stroke="${mix(collar[0][0] === 'gap' ? body : collar[0][0], '#000', 0.3)}" stroke-width="4"/>`)
  out.push('</g>')
  return out.join('')
}
