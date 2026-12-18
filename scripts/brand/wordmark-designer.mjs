// The website's BUILD-A-PLAYER lettering from the icon designer's vector title (owner 12-17: "I'd use his wordmark, it's a
// little cleaner"), finished the way the site's lettering is: his silver face (white to #C9C9C9), a light lip along
// every bottom edge and a softer one along the top edges, and a thin soft dark rim round the outside. His title.svg is
// only read (scripts/brand/designer.mjs); everything here is derived. Writes, at new names (no cache can serve an old copy):
//   public/brand/wordmark/bap-line.svg        BUILD-A-PLAYER on one line, on the frame of the cut it replaces (1388x145)
//   public/brand/wordmark/bap-line-726.webp   the same for the share cards' canvas (lib/wordmark.js WM_LINE_CANVAS)
//   public/brand/wordmark/bap-line-484.webp, -1452.webp   with the 726, the line's srcSet for <img> (lib/wordmark.js WM_LINE)
//   public/brand/wordmark/bap-stack.svg       BUILD A over PLAYER, his letters, on the two-line cut's frame (680x250)
//   public/brand/wordmark/bap-tag.svg         his MAKE THE GOAT, for Home's lockup
//   public/brand/wordmark/bap-play-black.svg  P L A Y in near-black for the silver PLAY key (as play-black*.webp was)
// Run from the repo root: node scripts/brand/wordmark-designer.mjs
import fs from 'fs'
import { createRequire } from 'module'
import { ROOT, readSvg, svgSize } from './designer.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const OUT = ROOT + 'public/brand/wordmark/'
const src = readSvg('title.svg')
const paths = [...src.matchAll(/<path d="([^"]+)"([^>]*)\/>/g)].map(m => ({ d: m[1], rest: m[2] }))
// his file: B U I L D A P L A Y E R, the two hyphens, then MAKE THE GOAT (fill-opacity .87)
if (paths.length !== 15 || !/fill-opacity="0\.87"/.test(paths[14].rest)) throw new Error('title.svg: unexpected paths')
const L = Object.fromEntries('B U I L1 D A1 P L2 A2 Y E R h1 h2 tag'.split(' ').map((k, i) => [k, paths[i].d]))
const CAP = 80.6471   // his letters' height (U and D's bowl reach it; the rest stop at 79.32)
const fmt = v => +v.toFixed(3)
// the finish, in his units (1 unit is 1.61px of the one-line cut)
const DEFS = `<linearGradient id="s" x1="0" y1="0" x2="0" y2="${CAP}" gradientUnits="userSpaceOnUse"><stop stop-color="#FFF"/><stop offset="1" stop-color="#C9C9C9"/></linearGradient>
<filter id="f" x="-3%" y="-12%" width="106%" height="130%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="1.5"/><feOffset dy=".6"/><feGaussianBlur stdDeviation=".8"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .9 0" result="rim"/>
<feOffset in="SourceAlpha" dy="-2.2"/><feGaussianBlur stdDeviation=".6"/><feComposite in="SourceAlpha" operator="arithmetic" k2="1" k3="-1"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0" result="lip"/>
<feOffset in="SourceAlpha" dy="3.1"/><feGaussianBlur stdDeviation="1"/><feComposite in="SourceAlpha" operator="arithmetic" k2="1" k3="-1"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .4 0" result="top"/>
<feMerge><feMergeNode in="rim"/><feMergeNode in="SourceGraphic"/><feMergeNode in="top"/><feMergeNode in="lip"/></feMerge></filter>`
const svg = (w, h, body, defs = DEFS) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>\n`
// a run of his letters, scaled by k and its left top put at (x, y); `dx` moves single letters along (his units)
const run = (keys, k, x, y, dx = {}, fill = 'url(#s)') => `<g transform="translate(${fmt(x)} ${fmt(y)}) scale(${fmt(k)})" fill="${fill}">${keys.map(c => dx[c] ? `<path transform="translate(${fmt(dx[c])} 0)" d="${L[c]}"/>` : `<path d="${L[c]}"/>`).join('')}</g>`
const ALL = 'B U I L1 D h1 A1 h2 P L2 A2 Y E R'.split(' ')
// ── one line: the old cut's solid part was x 6..1381, y 5..139 of 1388x145; his line is 854.27 wide ────────────────
const kL = 1376 / 854.265, yL = 5 + (135 - CAP * kL) / 2
const line = svg(1388, 145, `<g filter="url(#f)">${run(ALL, kL, 6, yL)}</g>`)
fs.writeFileSync(OUT + 'bap-line.svg', line)
await sharp(Buffer.from(line), { density: 72 * 726 / 1388 }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(OUT + 'bap-line-726.webp')
// the same at 484 and 1452 wide: with the 726 these are WM_LINE's srcSet. Safari (and the app's WKWebView) draws an
// <img> SVG's filter at 1x and stretches it, so the lettering went soft on a phone (owner 12-18); a raster at the
// screen's density is sharp in every browser
for (const w of [484, 1452]) await sharp(Buffer.from(line), { density: 72 * w / 1388 }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(OUT + `bap-line-${w}.webp`)
// ── two lines, as the old stack set them: BUILD A (92px tall, centred on x 339) over PLAYER (131px tall from y 113) ──
const k1 = 92 / CAP, gap = 31.6, aX = 295.132 + gap - 341.596   // (A moved in to a word space after BUILD)
const w1 = (295.132 + gap + 66.176) * k1
const k2 = 131 / CAP, w2 = (854.265 - 454.94) * k2
const stack = svg(680, 250, `<g filter="url(#f)">${run(['B', 'U', 'I', 'L1', 'D', 'A1'], k1, 339 - w1 / 2, 4, { A1: aX })}</g><g filter="url(#f)">${run(['P', 'L2', 'A2', 'Y', 'E', 'R'], k2, 340 - w2 / 2 - 454.94 * k2, 113)}</g>`)
fs.writeFileSync(OUT + 'bap-stack.svg', stack)
// ── the tagline, his path as drawn (light grey, .87), cut to its own box ─────────────────────────────────────────
const tagBox = [115.5, 115.1, 623.7, 26.8]   // his MAKE THE GOAT spans x 116..738.7, y 115.6..141.4
const tagW = tagBox[2], tagH = tagBox[3]
const tag = `<svg xmlns="http://www.w3.org/2000/svg" width="${tagW}" height="${tagH}" viewBox="${tagBox.join(' ')}"><path d="${L.tag}" fill="#EEF3F0" fill-opacity=".87"/></svg>\n`
fs.writeFileSync(OUT + 'bap-tag.svg', tag)
// ── PLAY in near-black (#0B0D10, the key's lettering), on the old cut's 453x145 frame: P two px in, same letter height
const playBlack = `<svg xmlns="http://www.w3.org/2000/svg" width="453" height="145" viewBox="0 0 453 145">${run(['P', 'L2', 'A2', 'Y'], kL, 2 - 454.94 * kL, yL, {}, '#0B0D10')}</svg>\n`
fs.writeFileSync(OUT + 'bap-play-black.svg', playBlack)
for (const f of ['bap-line.svg', 'bap-line-726.webp', 'bap-line-484.webp', 'bap-line-1452.webp', 'bap-stack.svg', 'bap-tag.svg', 'bap-play-black.svg']) console.log(f, fs.statSync(OUT + f).size)
