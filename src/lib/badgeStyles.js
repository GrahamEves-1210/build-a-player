// Five football badge directions to choose from (owner 12-02: "generate 5 new football logo styles and show them to
// me"). Each draws a team's mark in a 100 x 100 box from the badge's own colours (teamBadge.js badgeLook) and letters.
// Preview only: nothing in the game uses these until one is picked.
import { badgeLook } from './teamBadge.js'
import { word } from './artType.js'

const INK = '#0a0c0f'
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const shade = (h, k) => hex(rgb(h).map(v => v * k))
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)) }
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
let seq = 0
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${body}</svg>`
const letters = (t, cx, cy, h, w, fill, line, u, o = {}) =>
  word('mono', t, cx + 1.4, cy + 1.6, h, w, { fill: INK, line: INK, lw: 7, track: 1.5, stretch: 1.05, id: u + 's' }) +
  word('mono', t, cx, cy, h, w, { fill, line, lw: 3, line2: INK, lw2: 2.2, track: 1.5, stretch: 1.05, id: u + 'm', ...o })
const acc = L => (L.r && Math.abs(lum(L.r) - lum(L.f)) > 0.05 ? L.r : lum(L.f) > 0.5 ? shade(L.f, 0.45) : '#ffffff')

// 1. HELMET: a side-view helmet in the team's shell colour, its centre stripe, the facemask, the letters on the shell
function helmet(team) {
  const L = badgeLook('nfl', team), u = 'h' + (++seq), a = acc(L)
  const shell = 'M20 64C14 40 30 18 56 18C78 18 92 34 90 54L88 62L74 64L70 74H40C30 74 22 70 20 64Z'
  return svg(`<defs><clipPath id="${u}c"><path d="${shell}"/></clipPath></defs>` +
    `<ellipse cx="54" cy="86" rx="34" ry="4" fill="#000" opacity=".35"/>` +
    `<path d="${shell}" fill="${L.f}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${u}c)"><path d="M18 30C34 16 60 12 84 22" fill="none" stroke="${a}" stroke-width="5"/><path d="M18 30C34 16 60 12 84 22" fill="none" stroke="${INK}" stroke-width="1" opacity=".5" transform="translate(0 3.4)"/>` +
    `<path d="M20 60C40 70 70 70 90 56V80H20Z" fill="#000" opacity=".18"/></g>` +
    `<path d="M86 46H98M84 56H98M90 44V68M96 44V68" stroke="#cfd4d8" stroke-width="2.6" stroke-linecap="round" fill="none"/>` +
    `<path d="M86 46H98M84 56H98M90 44V68M96 44V68" stroke="${INK}" stroke-width=".8" fill="none" opacity=".5"/>` +
    `<circle cx="66" cy="52" r="5" fill="${INK}"/><circle cx="66" cy="52" r="2.6" fill="${shade(L.f, 0.6)}"/>` +
    letters(L.t ?? team, 46, 46, 18, 38, L.i, lum(L.i) > 0.7 ? INK : '#fff', u))
}

// 2. STRIPED SHIELD: a tall sharp shield, two diagonal stripes corner to corner, the letters stacked heavy over them
function stripes(team) {
  const L = badgeLook('nfl', team), u = 'p' + (++seq), a = acc(L)
  const S = 'M14 10H86V48C86 70 70 84 50 94C30 84 14 70 14 48Z'
  return svg(`<defs><clipPath id="${u}c"><path d="${S}"/></clipPath></defs>` +
    `<path d="${S}" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="${S}" fill="${L.f}"/>` +
    `<g clip-path="url(#${u}c)"><path d="M-10 64L70 -16H86L6 64Z" fill="${a}"/><path d="M10 84L90 4H98L18 84Z" fill="${a}" opacity=".85"/>` +
    `<path d="M-10 64L70 -16" stroke="${INK}" stroke-width="1" opacity=".4"/></g>` +
    `<path d="${S}" fill="none" stroke="#fff" stroke-width="1.2" transform="translate(50 50) scale(.9) translate(-50 -50)" opacity=".8"/>` +
    letters(team, 50, 50, team.length >= 3 ? 26 : 32, 62, L.i, lum(L.i) > 0.7 ? INK : '#fff', u))
}

// 3. STITCHED BALL: a flat football split two-tone down a bold white stitched seam, the letters across the seam
function ball(team) {
  const L = badgeLook('nfl', team), u = 'b' + (++seq), a = acc(L)
  const B = 'M4 50C16 22 36 14 50 14C64 14 84 22 96 50C84 78 64 86 50 86C36 86 16 78 4 50Z'
  return svg(`<defs><clipPath id="${u}c"><path d="${B}"/></clipPath></defs>` +
    `<path d="${B}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${u}c)"><rect width="50" height="100" fill="${L.f}"/><rect x="50" width="50" height="100" fill="${shade(L.f, 0.7)}"/>` +
    `<path d="M50 6V94" stroke="#fff" stroke-width="3"/>${[20, 28, 36, 64, 72, 80].map(y => `<path d="M45.5 ${y}H54.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`).join('')}` +
    `<path d="M18 26C10 40 10 60 18 74M82 26C90 40 90 60 82 74" stroke="${a}" stroke-width="3" fill="none"/></g>` +
    letters(team, 50, 50, team.length >= 3 ? 24 : 30, 66, L.i, lum(L.i) > 0.7 ? INK : '#fff', u))
}

// 4. YARD-LINE ROUNDEL: a stadium dial: yard hash marks round the inside of the ring, a star row, the letters on turf
function roundel(team) {
  const L = badgeLook('nfl', team), u = 'r' + (++seq), a = acc(L)
  let ticks = ''
  for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 2, r0 = i % 5 ? 36 : 33, x0 = 50 + Math.cos(t) * r0, y0 = 50 + Math.sin(t) * r0, x1 = 50 + Math.cos(t) * 39, y1 = 50 + Math.sin(t) * 39; ticks += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="#fff" stroke-width="${i % 5 ? 0.8 : 1.6}" opacity=".85"/>` }
  const star = (x, y) => `<path d="M${x} ${y - 2.6}L${x + 0.8} ${y - 0.8}L${x + 2.6} ${y - 0.8}L${x + 1.2} ${y + 0.4}L${x + 1.7} ${y + 2.4}L${x} ${y + 1.2}L${x - 1.7} ${y + 2.4}L${x - 1.2} ${y + 0.4}L${x - 2.6} ${y - 0.8}L${x - 0.8} ${y - 0.8}Z" fill="${a}"/>`
  return svg(`<circle cx="50" cy="50" r="46" fill="${INK}"/><circle cx="50" cy="50" r="43" fill="${a}"/><circle cx="50" cy="50" r="40" fill="${L.f}"/>` + ticks +
    `<circle cx="50" cy="50" r="31" fill="${shade(L.f, 0.82)}" stroke="#fff" stroke-width="1"/>` +
    `<path d="M19 50H81" stroke="#fff" stroke-width=".8" opacity=".35"/>` + star(40, 73) + star(50, 75) + star(60, 73) +
    letters(team, 50, 47, team.length >= 3 ? 20 : 25, 46, L.i, lum(L.i) > 0.7 ? INK : '#fff', u))
}

// 5. MONOGRAM PLATE: the letters big and interlocked on a rounded steel plate with an enamel field and rivets
function plate(team) {
  const L = badgeLook('nfl', team), u = 'm' + (++seq), a = acc(L)
  const P = 'M12 22Q12 14 20 14H80Q88 14 88 22V70Q88 78 80 80L50 88L20 80Q12 78 12 70Z'
  return svg(`<defs><linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf0"/><stop offset=".5" stop-color="#aab2b9"/><stop offset="1" stop-color="#6d767e"/></linearGradient></defs>` +
    `<path d="${P}" fill="#000" opacity=".35" transform="translate(0 2.5)"/>` +
    `<path d="${P}" fill="url(#${u}g)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="${P}" fill="${L.f}" transform="translate(50 50) scale(.86) translate(-50 -50)" stroke="${a}" stroke-width="2"/>` +
    [[20, 21], [80, 21], [20, 72], [80, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#5d666e" stroke="#e9edf0" stroke-width=".5"/>`).join('') +
    word('mono', team, 51.6, 51.8, team.length >= 3 ? 30 : 36, 62, { fill: INK, line: INK, lw: 7, track: -3, stretch: 1.1, id: u + 's' }) +
    word('mono', team, 50, 50, team.length >= 3 ? 30 : 36, 62, { fill: L.i, line: a, lw: 3.4, line2: INK, lw2: 2, track: -3, stretch: 1.1, id: u + 'm' }))
}

export const STYLES = [['HELMET', helmet], ['STRIPED SHIELD', stripes], ['STITCHED BALL', ball], ['YARD-LINE ROUNDEL', roundel], ['MONOGRAM PLATE', plate]]
