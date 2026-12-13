// ARI: the A's top stroke streams back off the stem as a two-feather crest, the cardinal's crest laid flat by speed.
// Cardinal red, white edge.
//   node scripts/logos/marks/ARI.mjs   → public/logos/letters/ARI.svg
import { writeFileSync } from 'node:fs'
import { word, pathOf, place, SIZE, SLANT } from '../kit.mjs'

const RED = '#97233F', WHITE = '#FFFFFF'
const { h, s, c } = SIZE[3]
const AW = 134, RW = 134, IW = 64
const wd = word('ARI', { widths: { 0: AW, 1: RW, 2: IW }, gap: 12 })
const H = wd.height, Wd = wd.width
const [A, R, I] = wd.letters.map(l => l.contours)

// the crest: the A loses its top-left corner cut; the top stroke carries on back past the stem as two feathers, a long
// one over a short one, each undercut at 45
const CREST = 60, F2 = 40, NOTCH = 18
const low = CREST - F2 + NOTCH
A[0].splice(0, 1, [0, F2 + low], [-low, F2], [-(CREST - F2), F2], [-CREST, 0])
A[0].pop()

// the R's leg redrawn for this width: a full-weight stroke from the bowl to the baseline, clear of the stem
const rx = wd.letters[1].x, m = h * 0.58, LEG = 48
R[0] = [[0, 0], [RW - c, 0], [RW, c], [RW, m - c], [RW - c, m], [RW, h], [RW - LEG, h], [RW - LEG - c, m], [s, m], [s, h], [0, h]].map(([x, y]) => [x + rx, y])

const letters = [...A, ...R, ...I]
// the keyline's shape: the three letters, plus the pocket between the R's waist and the I, which would otherwise be a
// stray hole in the edge
const ix = wd.letters[2].x + (IW - s) / 2
const outer = [A[0], R[0], I[0], [[rx + RW - c, m - c], [ix, m - c], [ix, h - 20], [rx + RW - c, h - 20]]]
const TAN = Math.tan(SLANT * Math.PI / 180), KEY = 14
const x0 = -CREST + H * TAN, x1 = Wd + H * TAN
// (the crest's point carries the keyline's mitre further out than the edge does: 2.2 keylines)
const P = place(0, H, { cx: 256 - (x0 - KEY * 1.2 + x1) / 2 + (H * TAN) / 2 })
const edge = { l: P.tx + x0 - KEY * 2.2, r: P.tx + x1 + KEY, t: P.ty - KEY, b: P.ty + H + KEY }
if (edge.l < 16 || edge.r > 496 || edge.t < 16 || edge.b > 496) throw new Error('ARI outside the 16-496 box ' + JSON.stringify(edge))

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="${P.transform}">` +
  `<path d="${pathOf(outer)}" fill="${WHITE}" stroke="${WHITE}" stroke-width="${KEY * 2}" stroke-linejoin="miter" stroke-miterlimit="4"/>` +
  `<path d="${pathOf(letters)}" fill="${RED}" fill-rule="evenodd"/>` +
  `</g></svg>\n`
if (svg.length > 6000) throw new Error('ARI over 6 KB')
writeFileSync(new URL('../../../public/logos/letters/ARI.svg', import.meta.url), svg)
console.log('ARI.svg', svg.length, 'bytes', JSON.stringify(edge))
