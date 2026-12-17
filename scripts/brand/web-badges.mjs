// The website's three trait hexagons as SVG (owner 12-17), from the icon designer's marks (scripts/brand/designer.mjs:
// his red recoloured to the blue the way badges-green.mjs does it). Each one is drawn on the same frame as the cut
// it replaces (public/brand/goat/badge-*-blue.webp: same width, height and soft shadow margin), with the hexagon on
// that cut's solid box, so goat-lockup.css places it exactly where the webp stood. New names (hex-*.svg) so no cache
// can serve an old copy.
// Run from the repo root: node scripts/brand/web-badges.mjs
import fs from 'fs'
import { ROOT, readSvg, recolour, svgSize, MARK, BLUE } from './designer.mjs'
// the webp cut's frame and its hexagon's solid box (alpha > 240), measured from public/brand/goat/badge-*-blue.webp
const CUT = { arm: { W: 299, H: 308, box: [55, 12, 181, 209] }, bolt: { W: 184, H: 223, box: [21, 7, 147, 168] }, brain: { W: 299, H: 309, box: [54, 13, 182, 209] } }
// the cut's soft shadow, as measured on it: darkest just under the foot, gone about 70px below, faint at the sides
const SH = { dy: +(process.env.SH_DY ?? 36), blur: +(process.env.SH_BLUR ?? 26), op: +(process.env.SH_OP ?? 0.26) }
export function hexSvg(b, TO = BLUE) {
  const c = CUT[b], txt = recolour(readSvg(MARK[b]), TO), [w, h] = svgSize(txt)
  // (the hexagon's own solid part in its picture: the full width, and from y 1.6 to h - 3.5)
  const top = 1.6, bot = h - 3.5, k = c.box[2] / w, s = c.box[2] / 184   // (the shadow scales with the badge)
  const x = c.box[0], y = c.box[1] + c.box[3] / 2 - (top + bot) / 2 * k
  const inner = txt.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\bid="([^"]+)"/g, `id="${b}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${b}-$1)`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${c.W}" height="${c.H}" viewBox="0 0 ${c.W} ${c.H}" fill="none"><defs><filter id="${b}-sh" filterUnits="userSpaceOnUse" x="0" y="0" width="${c.W}" height="${c.H}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${(SH.blur * s).toFixed(2)}"/><feOffset dy="${(SH.dy * s).toFixed(2)}"/><feComponentTransfer><feFuncA type="linear" slope="${SH.op}"/></feComponentTransfer></filter></defs>`
    + `<g filter="url(#${b}-sh)"><path fill="#000" d="${txt.match(/<path d="([^"]+)"/)[1]}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)})"/></g>`
    + `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(w * k).toFixed(2)}" height="${(h * k).toFixed(2)}" viewBox="0 0 ${w} ${h}" overflow="visible">${inner}</svg></svg>\n`
}
if (process.argv[1]?.endsWith('web-badges.mjs')) for (const b of Object.keys(CUT)) { const f = `public/brand/goat/hex-${b}-blue.svg`; fs.writeFileSync(ROOT + f, hexSvg(b)); console.log(f, fs.statSync(ROOT + f).size, 'bytes') }
