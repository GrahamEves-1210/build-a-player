// The clean build's filler head on the basketball figure (public/genericdark.webp / genericlight.webp: a faceless
// head, neck and the top of a black jersey, the one the legends without a photo wear). A photo is framed by its face
// and faded out round the bottom; this art is placed by its neck instead, so the neck fills the figure's V-neck
// exactly: the base of the art's neck sits on the top of the figure's neckline, the art's neck is the figure's neck
// width (which makes the head the figure's own head size), and the art's own V (skin) runs a little past the
// figure's V at the sides and the tip, so no gap, none of the art's black jersey and no back collar show in the V.
// Behind the figure (z 1), so the figure's shoulders cover the art's shoulders. Measured from the files (art px):
//   dark  577x432: neck 235-344 at y 180-235, widens from y 240, its V's tip at y 337
//   light 577x433: neck 236-343 at y 195-245, widens from y 250, its V's tip at y 349
// and the figure (basketballsilhouetteheadless.png, 936x897): neck 445-500, the V's top at y 104 (440-504 wide),
// its tip at (472, 151).
import { CLEAN } from './platform'

export const FILLER = /\/generic(dark|light)\.webp$/
// art px → figure px (k), and the art's point that goes on the top of the figure's neckline, centred on the neck
const ART = {
  dark:  { w: 577, h: 432, k: 0.515, ax: 289.5, ay: 240, tip: 337 },
  light: { w: 577, h: 433, k: 0.52,  ax: 289.5, ay: 250, tip: 349 },
}
// the art is cut to its head and neck: the column ear to ear (art x 212-367), down to just past its V's tip. Its
// shoulders and arms hang down where the figure's arms are raised, and showed beside the chest under the armpits
const COL = [212, 367]
// the top of the figure's V-neck, centred on its neck (figure px)
export const FIG_NECK = { x: 472, y: 104 }

// the clean build's filler head on a basketball figure: placed by its neck (the website keeps the photo framing,
// legends without a photo included)
export const fitsFiller = src => CLEAN && FILLER.test(String(src ?? ''))

// left/top: the figure's neck point (FIG_NECK) in the box, as CSS lengths; unit: screen px per figure px
export function FillerHead({ src, left, top, unit, zIndex = 1 }) {
  const a = ART[FILLER.exec(src)?.[1] ?? 'dark']
  const s = a.k * unit
  return (
    <div style={{ position: 'absolute', left, top, width: 0, height: 0, zIndex, pointerEvents: 'none' }}>
      <img
        src={src} alt="" draggable={false}
        onError={e => { e.currentTarget.style.display = 'none' }}
        style={{
          position: 'absolute', left: `${-a.ax * s}px`, top: `${-a.ay * s}px`, width: `${a.w * s}px`, height: 'auto',
          maxWidth: 'none', filter: 'saturate(0.75) contrast(1.05)',
          clipPath: `inset(0 ${(a.w - COL[1]) / a.w * 100}% ${(a.h - a.tip - 18) / a.h * 100}% ${COL[0] / a.w * 100}%)`,
        }}
      />
    </div>
  )
}
