// The NBA's letter marks: the football family (lib/letterMark.js, scripts/logos/STYLE.md) with one basketball touch.
// Same block letters leaning 10 degrees in the team's colour, same white keyline and dark edge. The bar under the word
// has round ends, and where the football bar breaks near its front end there is a ball: a round dot in the same second
// colour. No logo, mascot or symbol of any team or league.
//   nbaLetterMarkSvg(code)   the SVG, or null for a code that isn't an NBA team's (the game's codes: data/jersey-index.json)
import { word, pathOf, SLANT, KEY, EDGE, BAR, INK, bays } from './letterMark.js'

const r1 = v => Math.round(v * 10) / 10
// [fill, bar(, edge)]: the game's two colours (jersey-index.json teams.nba). Where the second is black or white the bar
// takes the team's other known colour (silver, a third colour) or the fill; a pale second colour that would vanish on
// the white keyline takes the team's other colour.
export const NBA_LETTER_TEAMS = {
  ATL: ['#E03A3E', '#C1D32F'], BOS: ['#007A33', '#BA9653'], BKN: ['#000000', '#A5ACAF'], CHA: ['#1D1160', '#00788C'],
  CHI: ['#CE1141', '#000000'], CLE: ['#6F263D', '#FFB81C'], DAL: ['#00538C', '#A9B6BD'], DEN: ['#0E2240', '#FEC524'],
  DET: ['#C8102E', '#1D42BA'], GSW: ['#1D428A', '#FFC72C'], HOU: ['#CE1141', '#A9B6BD'], IND: ['#002D62', '#FDBB30'],
  LAC: ['#C8102E', '#1D428A'], LAL: ['#552583', '#FDB927'], MEM: ['#12173F', '#5D76A9'], MIA: ['#98002E', '#F9A01B'],
  MIL: ['#00471B', '#0077C0'], MIN: ['#0C2340', '#78BE20'], NOP: ['#0C2340', '#85714D'], NYK: ['#006BB6', '#F58426'],
  OKC: ['#007AC1', '#EF3B24'], ORL: ['#0077C0', '#A9B6BD'], PHI: ['#006BB6', '#ED174C'], PHX: ['#1D1160', '#E56020'],
  POR: ['#E03A3E', '#000000'], SAC: ['#5A2D81', '#63727A'], SAS: ['#000000', '#A9B6BD'], TOR: ['#CE1141', '#A1A1A4'],
  UTA: ['#002B5C', '#F9A01B'], WAS: ['#002B5C', '#E31837'],
}
const BALL = { d: 42, gap: 16 }   // the ball at the bar's front end, and the gap between it and the bar

// a round-ended bar and a circle, as path data
const pill = (x0, x1, y0, h) => { const r = h / 2
  return `M${r1(x0 + r)} ${r1(y0)}H${r1(x1 - r)}A${r} ${r} 0 0 1 ${r1(x1 - r)} ${r1(y0 + h)}H${r1(x0 + r)}A${r} ${r} 0 0 1 ${r1(x0 + r)} ${r1(y0)}Z` }
const circle = (cx, cy, d) => { const r = d / 2
  return `M${r1(cx - r)} ${r1(cy)}A${r} ${r} 0 1 0 ${r1(cx + r)} ${r1(cy)}A${r} ${r} 0 1 0 ${r1(cx - r)} ${r1(cy)}Z` }

const MADE = new Map()
export function nbaLetterMarkSvg(code) {
  const team = NBA_LETTER_TEAMS[code]
  if (!team) return null
  if (MADE.has(code)) return MADE.get(code)
  const [fill, pop0, edge = INK] = team
  const pop = pop0 === '#FFFFFF' ? fill : pop0
  const W = word(code)
  const outer = pathOf([...W.letters.map(l => l.contours[0]), ...W.letters.flatMap(l => bays(l, W.o))])
  const y0 = W.height + BAR.gap, cy = y0 + BAR.h / 2, y1 = cy + BALL.d / 2
  const bx = W.width - BALL.d / 2
  const bar = pill(0, W.width - BALL.d - BALL.gap, y0, BAR.h) + circle(bx, cy, BALL.d)
  const sil = outer + pill(0, W.width, y0, BAR.h) + circle(bx, cy, BALL.d)
  const lean = Math.tan(SLANT * Math.PI / 180)
  const left = Math.min(0, -(y1 - W.height) * lean), right = W.width + W.height * lean
  // (two wide letters, MEM: the whole mark scaled down to keep its edge inside the canvas)
  const k = Math.min(1, 510 / (right - left + (KEY + EDGE) * 2)), fit = k < 1 ? `translate(256 256) scale(${k.toFixed(4)}) translate(-256 -256) ` : ''
  const T = `${fit}translate(${r1(256 - (left + right) / 2)} ${r1(256 - y1 / 2)}) translate(0 ${W.height}) skewX(-${SLANT}) translate(0 ${-W.height})`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${T}">` +
    `<path d="${sil}" fill="${edge}" stroke="${edge}" stroke-width="${(KEY + EDGE) * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${sil}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="2"/>` +
    `<path d="${W.d}" fill="${fill}" fill-rule="evenodd"/><path d="${bar}" fill="${pop}"/></g></svg>`
  MADE.set(code, svg)
  return svg
}
