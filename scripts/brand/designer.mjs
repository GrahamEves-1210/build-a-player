// The icon designer's vector art (owner 12-17), as delivered: assets/brand-src/icon-designer/BuildAPlayer.icon/
// (Icon Composer: icon.json + Assets/*.svg). Those files are only ever read; everything made from them is derived here.
//   mark 01 = arm, mark 02 = brain, mark 03 = bolt (red hexagons); mascot.svg = the brown-headed goat with the ball;
//   mascot dark mode.svg = the black-headed goat; title.svg = BUILD-A-PLAYER over MAKE THE GOAT; bg color.svg = the
//   green stripes; dark mode bg.svg = the black stripes.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') + '/'
export const DES = ROOT + 'assets/brand-src/icon-designer/BuildAPlayer.icon/'
export const MARK = { arm: 'mark 01.svg', brain: 'mark 02.svg', bolt: 'mark 03.svg' }
export const readSvg = f => fs.readFileSync(DES + 'Assets/' + f, 'utf8')
export const svgSize = txt => { const m = txt.match(/<svg[^>]*\bwidth="([\d.]+)"[^>]*\bheight="([\d.]+)"/); return [+m[1], +m[2]] }
// the Build-A-Player cobalt (owner 12-16, #0057c4) and the game's jade, the way scripts/brand/badges-green.mjs recolours
// the red: a colour that is a shade of the red keeps that shade in the new colour (the red's full 252 = the colour itself)
export const BLUE = [0x00, 0x57, 0xC4], JADE = [0x00, 0xC2, 0x8A]
const hex2 = v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
export function recolour(txt, TO, RED = 252) {
  return txt.replace(/#([0-9a-f]{6})\b/gi, (m, h) => { const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16)
    if (r - Math.max(g, b) < 100) return m; const s = r / RED; return '#' + TO.map(c => hex2(c * s)).join('').toUpperCase() })
}
// the name alone: title.svg without its last path (MAKE THE GOAT, the one path outside the lettering's group), cut
// to the name's own height (the group's filter box is 82.73 tall)
export function titleOnly(txt) {
  const [w] = svgSize(txt), H = 82.7318
  const out = txt.replace(/<\/g>\s*<path[^>]*fill-opacity="0\.87"\/>/, '</g>')
  if (out === txt) throw new Error('title.svg: tagline path not found')
  return out.replace(/<svg[^>]*>/, `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">`)
}
// icon.json: every layer's picture, scale and move. Icon Composer centres a layer's picture (its size in points) on the
// 1024pt canvas, scales it about its middle, then moves it by translation-in-points (y down). The first layer listed
// in a group, and the first group, are on top.
export function iconLayout() {
  const j = JSON.parse(fs.readFileSync(DES + 'icon.json', 'utf8')), out = []
  j.groups.forEach((g, gi) => g.layers.forEach((l, li) => out.push({ name: l.name, file: l['image-name'], hidden: !!l.hidden, scale: l.position?.scale ?? 1, t: l.position?.['translation-in-points'] ?? [0, 0], z: -(gi * 100 + li) })))
  return out
}
// a layer as an SVG on a canvas of S px (S/1024 px a point), at its icon.json place; `txt` may be a recoloured copy
export function placed(layer, txt, S = 1024) {
  const k = S / 1024, [w, h] = svgSize(txt), sw = w * layer.scale * k, sh = h * layer.scale * k
  const x = (S - sw) / 2 + layer.t[0] * k, y = (S - sh) / 2 + layer.t[1] * k
  const inner = txt.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><svg x="${x}" y="${y}" width="${sw}" height="${sh}" viewBox="0 0 ${w} ${h}" overflow="visible">${inner}</svg></svg>`, box: [x, y, sw, sh] }
}
// The bottom finger on the ball without its lit grey (mascot.svg path 219; owner 12-17: it read as a fifth knuckle). The
// site goat does the same in scripts/brand/goat-designer.mjs (BY_PATH)
// (and the dark bump under it filled with the ball's brown, its edge straight and its corners eased)
export function fingerFix(txt) { let i = -1; return txt.replace(/<path [^>]*\/>/g, m => (++i === 219 ? m.replace(/fill="#[0-9A-Fa-f]{6}"/, 'fill="#0D0E0F"') : i === 221 ? m + '<path d="M34 510 Q32.3 510 31.42 511.79 L18.38 538.21 Q17.5 540 19.5 540 L27.5 534 L31.3 528 L32.8 522 L32.8 516 L34 510 Z" fill="#64361F"/>' : m)) }
