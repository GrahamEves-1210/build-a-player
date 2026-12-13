// The letter marks' shared kit (public/logos/letters/*.svg): one block alphabet drawn here from straight lines and
// 45-degree corners, so all 32 marks come from the same hand. Nothing here is a font or traced from one: every glyph
// is a few polygons on a grid, worked out below. A mark starts from word() and is then designed on its own (cuts,
// joins, stretched strokes, the team's colours): scripts/logos/STYLE.md has the rules.
//
//   glyph(ch, { w, h, s, c })  → [contour, ...]   contour = [[x, y], ...], origin top left, y down; counters are extra
//                                                 contours (fill-rule evenodd)
//   word(code, opts)           → { d, width, height, letters: [{ ch, x, w, contours }] }   laid out left to right
//   pathOf(contours)           → an SVG path d
//   move / scaleX helpers for a mark's own edits
const r1 = v => Math.round(v * 10) / 10
export const pathOf = cs => cs.map(c => 'M' + c.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L') + 'Z').join('')
export const move = (cs, dx, dy = 0) => cs.map(c => c.map(([x, y]) => [x + dx, y + dy]))

// the inside corner that keeps a chamfered stroke the same weight all the way round
const inner = (c, s) => Math.max(0, c - 0.586 * s)

const G = {
  A: ({ w, h, s, c }) => { const ci = inner(c, s), b0 = h * 0.56, b1 = b0 + s * 0.8
    return [[[c, 0], [w - c, 0], [w, c], [w, h], [w - s, h], [w - s, b1], [s, b1], [s, h], [0, h], [0, c]],
      [[s + ci, s], [w - s - ci, s], [w - s, s + ci], [w - s, b0], [s, b0], [s, s + ci]]] },
  B: ({ w, h, s, c }) => { const ci = inner(c, s), k = c * 0.6, m0 = (h - s) / 2, m1 = (h + s) / 2
    return [[[0, 0], [w - c, 0], [w, c], [w, h / 2 - k], [w - k, h / 2], [w, h / 2 + k], [w, h - c], [w - c, h], [0, h]],
      [[s, s], [w - s - ci, s], [w - s, s + ci], [w - s, m0 - ci], [w - s - ci, m0], [s, m0]],
      [[s, m1], [w - s - ci, m1], [w - s, m1 + ci], [w - s, h - s - ci], [w - s - ci, h - s], [s, h - s]]] },
  C: ({ w, h, s, c }) => { const ci = inner(c, s), t = h * 0.13
    return [[[c, 0], [w - c, 0], [w, c], [w, s + t], [w - s, s + t], [w - s, s + ci], [w - s - ci, s], [s + ci, s], [s, s + ci], [s, h - s - ci], [s + ci, h - s],
      [w - s - ci, h - s], [w - s, h - s - ci], [w - s, h - s - t], [w, h - s - t], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]]] },
  D: ({ w, h, s, c }) => { const ci = inner(c, s)
    return [[[0, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [0, h]], [[s, s], [w - s - ci, s], [w - s, s + ci], [w - s, h - s - ci], [w - s - ci, h - s], [s, h - s]]] },
  E: ({ w, h, s }) => [[[0, 0], [w, 0], [w, s], [s, s], [s, (h - s) / 2], [w * 0.86, (h - s) / 2], [w * 0.86, (h + s) / 2], [s, (h + s) / 2], [s, h - s], [w, h - s], [w, h], [0, h]]],
  F: ({ w, h, s }) => [[[0, 0], [w, 0], [w, s], [s, s], [s, (h - s) / 2], [w * 0.86, (h - s) / 2], [w * 0.86, (h + s) / 2], [s, (h + s) / 2], [s, h], [0, h]]],
  G: ({ w, h, s, c }) => { const ci = inner(c, s), t = h * 0.13
    return [[[c, 0], [w - c, 0], [w, c], [w, s + t], [w - s, s + t], [w - s, s + ci], [w - s - ci, s], [s + ci, s], [s, s + ci], [s, h - s - ci], [s + ci, h - s],
      [w - s - ci, h - s], [w - s, h - s - ci], [w - s, (h + s) / 2], [w * 0.5, (h + s) / 2], [w * 0.5, (h - s) / 2], [w, (h - s) / 2], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]]] },
  H: ({ w, h, s }) => [[[0, 0], [s, 0], [s, (h - s) / 2], [w - s, (h - s) / 2], [w - s, 0], [w, 0], [w, h], [w - s, h], [w - s, (h + s) / 2], [s, (h + s) / 2], [s, h], [0, h]]],
  // (a slab I: bars top and bottom, so it holds its place between wider letters)
  I: ({ w, h, s }) => { const b = s * 0.78, x0 = (w - s) / 2, x1 = (w + s) / 2
    return [[[0, 0], [w, 0], [w, b], [x1, b], [x1, h - b], [w, h - b], [w, h], [0, h], [0, h - b], [x0, h - b], [x0, b], [0, b]]] },
  J: ({ w, h, s, c }) => { const ci = inner(c, s), t = h * 0.13
    return [[[w - s, 0], [w, 0], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, h - s - t], [s, h - s - t], [s, h - s - ci], [s + ci, h - s], [w - s - ci, h - s], [w - s, h - s - ci]]] },
  K: ({ w, h, s }) => [[[0, 0], [s, 0], [s, h * 0.4], [w - s * 1.25, 0], [w, 0], [s * 1.75, h * 0.5], [w, h], [w - s * 1.25, h], [s, h * 0.6], [s, h], [0, h]]],
  L: ({ w, h, s }) => [[[0, 0], [s, 0], [s, h - s], [w, h - s], [w, h], [0, h]]],
  // (the stems a little lighter than the family's, so the V between them keeps a full stroke and reaches the baseline)
  M: ({ w, h, s }) => { const sm = s * 0.82, nx = sm * 1.05, a = h * 0.52, m = a / (w / 2 - nx), dy = Math.min(h - a, 0.8 * s * Math.sqrt(1 + m * m)), y1 = a + dy - m * (w / 2 - sm)
    return [[[0, 0], [nx, 0], [w / 2, a], [w - nx, 0], [w, 0], [w, h], [w - sm, h], [w - sm, y1], [w / 2, a + dy], [sm, y1], [sm, h], [0, h]]] },
  N: ({ w, h, s }) => [[[0, 0], [s * 1.1, 0], [w - s, h * 0.62], [w - s, 0], [w, 0], [w, h], [w - s * 1.1, h], [s, h * 0.38], [s, h], [0, h]]],
  O: ({ w, h, s, c }) => { const ci = inner(c, s)
    return [[[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]],
      [[s + ci, s], [w - s - ci, s], [w - s, s + ci], [w - s, h - s - ci], [w - s - ci, h - s], [s + ci, h - s], [s, h - s - ci], [s, s + ci]]] },
  P: ({ w, h, s, c }) => { const ci = inner(c, s), m = h * 0.6
    return [[[0, 0], [w - c, 0], [w, c], [w, m - c], [w - c, m], [s, m], [s, h], [0, h]], [[s, s], [w - s - ci, s], [w - s, s + ci], [w - s, m - s - ci], [w - s - ci, m - s], [s, m - s]]] },
  R: ({ w, h, s, c }) => { const ci = inner(c, s), m = h * 0.58
    return [[[0, 0], [w - c, 0], [w, c], [w, m - c], [w - c, m], [w, h], [w - s * 1.25, h], [Math.max(s, w - c - s * 1.25), m], [s, m], [s, h], [0, h]],
      [[s, s], [w - s - ci, s], [w - s, s + ci], [w - s, m - s - ci], [w - s - ci, m - s], [s, m - s]]] },
  S: ({ w, h, s, c }) => { const ci = inner(c, s), t = h * 0.13, m0 = (h - s) / 2, m1 = (h + s) / 2
    return [[[c, 0], [w - c, 0], [w, c], [w, s + t], [w - s, s + t], [w - s, s + ci], [w - s - ci, s], [s + ci, s], [s, s + ci], [s, m0 - ci], [s + ci, m0], [w - c, m0], [w, m0 + c],
      [w, h - c], [w - c, h], [c, h], [0, h - c], [0, h - s - t], [s, h - s - t], [s, h - s - ci], [s + ci, h - s], [w - s - ci, h - s], [w - s, h - s - ci], [w - s, m1 + ci], [w - s - ci, m1], [c, m1], [0, m1 - c], [0, c]]] },
  T: ({ w, h, s }) => [[[0, 0], [w, 0], [w, s], [(w + s) / 2, s], [(w + s) / 2, h], [(w - s) / 2, h], [(w - s) / 2, s], [0, s]]],
  U: ({ w, h, s, c }) => { const ci = inner(c, s)
    return [[[0, 0], [s, 0], [s, h - s - ci], [s + ci, h - s], [w - s - ci, h - s], [w - s, h - s - ci], [w - s, 0], [w, 0], [w, h - c], [w - c, h], [c, h], [0, h - c]]] },
  V: ({ w, h, s }) => [[[0, 0], [s * 1.15, 0], [w / 2, h * 0.7], [w - s * 1.15, 0], [w, 0], [w / 2 + s * 0.62, h], [w / 2 - s * 0.62, h]]],
  W: ({ w, h, s }) => G.M({ w, h, s }).map(c => c.map(([x, y]) => [x, h - y]).reverse()),
  X: ({ w, h, s }) => { const a = s * 1.1, p = s * 0.78, k = (h / 2) * (a - p) / (w / 2 - p)
    return [[[0, 0], [a, 0], [w / 2, h / 2 - k], [w - a, 0], [w, 0], [w / 2 + p, h / 2], [w, h], [w - a, h], [w / 2, h / 2 + k], [a, h], [0, h], [w / 2 - p, h / 2]]] },
  Y: ({ w, h, s }) => [[[0, 0], [s * 1.15, 0], [w / 2, h * 0.34], [w - s * 1.15, 0], [w, 0], [(w + s) / 2, h * 0.56], [(w + s) / 2, h], [(w - s) / 2, h], [(w - s) / 2, h * 0.56]]],
}
export const LETTERS = Object.keys(G)
export function glyph(ch, o) { const f = G[ch]; if (!f) throw new Error(`no glyph for ${ch}`); return f(o) }

// how wide a letter is, against the standard letter (w)
const WIDE = { M: 1.4, W: 1.4, X: 1.1, I: 0.6, L: 0.9, E: 0.92, F: 0.9, J: 0.9 }
// The family's proportions: three letters or two, on the 512 canvas (STYLE.md). A mark may change w for a letter
// (opts.widths: { 0: 140 }) and the tracking; it keeps h, s and c so the weight and the corners match its siblings.
export const SIZE = { 3: { w: 126, h: 232, s: 48, c: 30, gap: 14 }, 2: { w: 168, h: 256, s: 56, c: 34, gap: 18 } }
export function word(code, opts = {}) {
  const o = { ...SIZE[code.length === 2 ? 2 : 3], ...opts }
  let x = 0
  const letters = [...code].map((ch, i) => {
    const w = opts.widths?.[i] ?? Math.round(o.w * (WIDE[ch] ?? 1))
    const contours = move(glyph(ch, { ...o, w }), x)
    const L = { ch, x, w, contours }
    x += w + o.gap
    return L
  })
  const width = x - o.gap
  return { d: letters.map(l => pathOf(l.contours)).join(''), width, height: o.h, letters, o }
}
// where the word sits so that, slanted, it is centred on the 512 canvas: the transform for its group
export const SLANT = 10   // degrees, forward
export function place(width, height, { cx = 256, cy = 256 } = {}) {
  const lean = Math.tan(SLANT * Math.PI / 180) * height   // the top runs this far right of the bottom
  // skewX(-10) about the baseline: x' = x + (height - y) * tan
  const tx = cx - (width + lean) / 2, ty = cy - height / 2
  return { tx: r1(tx), ty: r1(ty), transform: `translate(${r1(tx)} ${r1(ty)}) translate(0 ${height}) skewX(-${SLANT}) translate(0 ${-height})` }
}
