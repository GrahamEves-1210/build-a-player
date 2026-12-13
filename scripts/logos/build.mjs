// The letter marks, one format for all 32 (the owner, 2026-12-13: "too stylized and specific to team: subtle details and
// a consistent format, easy to read"). node scripts/logos/build.mjs writes public/logos/letters/<CODE>.svg.
// The format: the kit's block letters, untouched, leaning 10 degrees; filled in the team's colour; a white keyline and a
// dark edge round the whole word (white reads on the app's dark, the edge on white); one short bar under the word in the
// team's second colour, broken once near its front end. Nothing else: a team is its letters and its two colours.
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { word, place, pathOf, SLANT } from './kit.mjs'
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'public', 'logos', 'letters')

// fill (the letters), pop (the bar), edge (the dark outline; near-black unless the team has a dark colour of its own).
// From src/data/nfl-teams.js; where its second colour is black, the bar takes the team's other known colour or white.
const INK = '#0B0D10'
const TEAMS = {
  ARI: ['#97233F', '#FFB612'], ATL: ['#A71930', '#A5ACAF'], BAL: ['#241773', '#9E7C0C'], BUF: ['#00338D', '#C60C30'],
  CAR: ['#0085CA', '#BFC0BF'], CHI: ['#C83803', '#FFFFFF', '#0B162A'], CIN: ['#FB4F14', '#FFFFFF', '#000000'], CLE: ['#FF3C00', '#FFFFFF', '#311D00'],
  DAL: ['#003594', '#869397'], DEN: ['#FB4F14', '#FFFFFF', '#002244'], DET: ['#0076B6', '#B0B7BC'], GB: ['#203731', '#FFB612'],
  HOU: ['#002244', '#A71930'], IND: ['#002C5F', '#A2AAAD'], JAX: ['#006778', '#D7A22A'], KC: ['#E31837', '#FFB81C'],
  LV: ['#A5ACAF', '#FFFFFF', '#000000'], LAC: ['#0080C6', '#FFC20E'], LAR: ['#003594', '#FFA300'], MIA: ['#008E97', '#F26A24'],
  MIN: ['#4F2683', '#FFC62F'], NE: ['#002244', '#B0B7BC'], NO: ['#D3BC8D', '#FFFFFF', '#101820'], NYG: ['#0B2265', '#A71930'],
  NYJ: ['#125740', '#FFFFFF'], PHI: ['#004C54', '#A5ACAF'], PIT: ['#FFB612', '#FFFFFF', '#101820'], SF: ['#AA0000', '#B3995D'],
  SEA: ['#002244', '#69BE28'], TB: ['#D50A0A', '#FF7900', '#34302B'], TEN: ['#4B92DB', '#C8102E', '#0C2340'], WAS: ['#773242', '#FFB612'],
}
const r1 = v => Math.round(v * 10) / 10
const KEY = 16, EDGE = 8          // the white keyline (16 closes the 30-wide slots in A, H and U cleanly), and the dark edge outside it
const BAR = { gap: 30, h: 18, cut: 0.82, slit: 14 }   // the bar: under the baseline, broken once at 82% of its length

// The bays: the half-closed insides of C, G, S, E, F, A, H and U (the C's bowl, the E's slots, the A's legs). The keyline
// only reaches 16 into them, which left a dark square in the middle (the owner, 12-13: "Cs have a square in them"), so
// they are filled with the keyline, as the closed counters of O, D and B are. Open sides (T, L, V, Y, K, X) stay open.
function bays(l, { h, s }) {
  const { w, x } = l, m0 = (h - s) / 2, m1 = (h + s) / 2, b1 = h * 0.56 + s * 0.8
  const R = (x0, y0, x1, y1) => [[x + x0, y0], [x + x1, y0], [x + x1, y1], [x + x0, y1]]
  switch (l.ch) {
    case 'C': case 'G': return [R(s, s, w, h - s)]
    case 'S': return [R(s, s, w, m0), R(0, m1, w - s, h - s)]
    case 'E': return [R(s, s, w, m0), R(s, m1, w, h - s)]
    case 'F': return [R(s, s, w, m0)]
    case 'A': return [R(s, b1, w - s, h)]
    case 'H': return [R(s, 0, w - s, m0), R(s, m1, w - s, h)]
    case 'U': return [R(s, 0, w - s, h - s)]
    default: return []
  }
}

for (const [code, [fill, pop, edge = INK]] of Object.entries(TEAMS)) {
  const W = word(code)
  // the word's silhouette (outer contours only: the counters fill with the keyline, so nothing closes to a hairline)
  const outer = pathOf([...W.letters.map(l => l.contours[0]), ...W.letters.flatMap(l => bays(l, W.o))])
  const y0 = W.height + BAR.gap, y1 = y0 + BAR.h, xc = W.width * BAR.cut
  const bars = [[[0, y0], [xc - BAR.slit, y0], [xc - BAR.slit, y1], [0, y1]], [[xc, y0], [W.width, y0], [W.width, y1], [xc, y1]]]
  const bar = pathOf(bars), barAll = pathOf([[[0, y0], [W.width, y0], [W.width, y1], [0, y1]]])
  const total = y1
  // centred on what is drawn: the lean runs the top to the right, the bar sits under the baseline
  const lean = Math.tan(SLANT * Math.PI / 180)
  const left = Math.min(0, -(total - W.height) * lean), right = W.width + W.height * lean
  const tx = 256 - (left + right) / 2, ty = 256 - total / 2
  const T = `translate(${r1(tx)} ${r1(ty)}) translate(0 ${W.height}) skewX(-${SLANT}) translate(0 ${-W.height})`
  const sil = outer + barAll
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${T}">` +
    `<path d="${sil}" fill="${edge}" stroke="${edge}" stroke-width="${(KEY + EDGE) * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${sil}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${W.d}" fill="${fill}" fill-rule="evenodd"/><path d="${bar}" fill="${pop === '#FFFFFF' ? fill : pop}"/></g></svg>\n`
  fs.writeFileSync(path.join(OUT, `${code}.svg`), svg)
}
console.log(Object.keys(TEAMS).length, 'marks')
