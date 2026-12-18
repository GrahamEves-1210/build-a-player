import './goat-lockup.css'
import { WM_LINE } from '../lib/wordmark'

// The website's logo on Home (owner 12-16: "on menu enlarge text and use the goat mascot over the text placed
// delicately, use all the assets around that that make sense"): his icon art, taken apart and laid out for the page.
// The goat stands behind the two-line BUILD A / PLAYER lettering, the ball in the corner the letters leave on the
// left and the brain badge in the one on the right, the other two badges where the art has them. No field, no icon
// box: the page is the background. Every sport's Home, the website only; basketball's is named Build-A-Bucket (name).
//   - pictures: public/brand/goat/, cut from assets/brand-src/goat-icon-source.png, sized by scripts/brand/goat-lockup.py
//     (lossless; three widths each, the browser takes the one the slot needs at the screen's density)
//   - layout: goat-lockup.css, all in em of the lockup's own size, so it is one shape at every size
// (?v=2 on the files: on 12-17 the edge kept a page-not-found answer for badge-arm-blue.webp from before the push, for a
// week; a new address skips it)
const V = '?v=2'
const set = (name, widths, full) => widths.map(w => `/brand/goat/${name}${w === full ? '' : `-${w}`}.webp${V} ${w}w`).join(', ')
// (sizes: how wide each is drawn: desktop on a tall window, desktop, a phone. goat-lockup.css sets the real sizes)
const at = (tall, desk, phone) => `(min-width: 1024px) and (min-height: 880px) ${tall}px, (min-width: 1024px) ${desk}px, ${phone}px`
// the figure behind the letters: 'goat' (his art as drawn), 'goat-brown' (the head recoloured), 'qb' (the
// helmeted quarterback). Owner 12-16 asked to try each; all four are the same size and cut (scripts/brand/goat-variants.mjs)
const FIGURE = 'goat-gd'   // (12-17: the icon designer's drawing in the brown goat's tones, scripts/brand/goat-designer.mjs)
// the lettering: 'line' (BUILD-A-PLAYER on one line with small hyphens, owner 12-16) or 'stack' (BUILD A over PLAYER)
const LAYOUT = 'line'
const PIC = {
  goat: { w: 765, h: 665, widths: [192, 384, 765], sizes: at(236, 192, 96) },
  stack: { w: 727, h: 303, widths: [291, 582, 727], sizes: at(320, 270, 206) },
  line: { w: 1388, h: 145, widths: [380, 760, 1388], sizes: at(500, 440, 340) },   // BUILD-A-PLAYER on one line: the designer's lettering, WM_LINE (scripts/brand/wordmark-designer.mjs)
  'badge-arm': { w: 299, h: 308, widths: [75, 150, 299], sizes: at(92, 75, 37) },
  'badge-bolt': { w: 184, h: 223, widths: [46, 92, 184], sizes: at(57, 46, 23) },
  'badge-brain': { w: 299, h: 309, widths: [75, 150, 299], sizes: at(92, 75, 37) },
}
const Pic = ({ name, file = name, alt = '', svg = false, src = null }) => {
  const p = PIC[name]
  // (the lettering is the designer's SVG, owner 12-17: the same file as every other wordmark on the site, lib/wordmark.js)
  if (src) return <img className={`gl-${name}`} src={src} width={p.w} height={p.h} alt={alt} decoding="async" draggable={false} />
  // (the hexagons are SVG, owner 12-17: the icon designer's marks in the blue, on the same frame as the webp cuts they
  // replace, scripts/brand/web-badges.mjs; one file serves every size)
  if (svg) return <img className={`gl-${name}`} src={`/brand/goat/${file}.svg`} width={p.w} height={p.h} alt={alt} decoding="async" draggable={false} />
  return <img className={`gl-${name}`} src={`/brand/goat/${file}-${p.widths[0]}.webp${V}`} srcSet={set(file, p.widths, p.w)} sizes={p.sizes} width={p.w} height={p.h} alt={alt} decoding="async" draggable={false} />
}

// The owner's picks (12-16, after trying the others on a dev switch that is gone now): the brown head, the name on
// one line, the badges in the build screen's blue (#0057c4, baked into their own pictures by
// scripts/brand/badges-green.mjs). FIGURE and LAYOUT above are those picks; the other pictures stay in
// public/brand/goat for the scripts that make these.
export default function GoatLockup({ name = 'Build A Player' }) {
  const fig = FIGURE, lay = LAYOUT
  return (
    <div className={`goat-lock goat-lock--${lay}`} role="img" aria-label={`${name}: Make the GOAT. The goat quarterback, ball in hand, behind the BUILD A PLAYER lettering`}>
      <Pic name="badge-bolt" file="hex-bolt-blue" svg />
      <Pic name="goat" file={fig} />
      <Pic name="badge-arm" file="hex-arm-blue" svg />
      <Pic name={lay} alt={name} src={lay === 'line' ? WM_LINE.src : null} />
      {/* (the tagline under the one-line lettering: the designer's own MAKE THE GOAT, 12-17; it was typed before) */}
      {lay === 'line' && <img className="gl-tag" src="/brand/wordmark/bap-tag.svg" width="623.7" height="26.8" alt="" decoding="async" draggable={false} />}
      <Pic name="badge-brain" file="hex-brain-blue" svg />
    </div>
  )
}
