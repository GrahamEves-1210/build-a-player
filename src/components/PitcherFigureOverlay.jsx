import svgRaw from '../assets/pit-figure-color.svg?raw'
import { warmSkin } from '../utils/footballSkin'
import FigureChestMarks from './FigureChestMarks'
import { BASEBALL_AS_BUCKET } from '../lib/baseballUi'

// The pitcher's figure (public/pitcher-silhouette.png, the owner's art, 12-15), at release: the uniform and the skin
// laid over the art from src/assets/pit-figure-color.svg (one path a part, traced on the art's own seams; "left" is
// the left of the picture, so the left sleeve is his throwing arm and the right shoe is his landing foot). The ball
// is the art's own. The build arrives under the basketball keys (lib/baseballUi.js BASEBALL_AS_BUCKET.pit), like the
// figure it replaced:
//   control    his face and neck (the skin of the pitcher the trait came from)
//   composure  the uniform: jersey and cap in the club's colour, the sleeve trim and the undershirt
//              at the neck in its second colour, the cap's logo, the place and the number on the chest
//   stamina    the pants (white at home, grey under a white-capped club) and the belt
//   velocity   the throwing arm's sleeve          fastball   the hand on the ball
//   curveball  the glove arm's sleeve and wrist   slider     the glove
//   changeup   the drive foot's shoe (left)       cutter     the landing foot's shoe (right)
export const PIT_FIG_W = 1024
export const PIT_FIG_H = 1536
const K = BASEBALL_AS_BUCKET.pit

const dOf = id => svgRaw.match(new RegExp(`<path id="${id}" d="([^"]+)"`))?.[1] ?? ''
const D = Object.fromEntries(['hair', 'cap', 'brim', 'face', 'collar', 'jersey', 'left sleeve trim', 'right sleeve trim', 'left sleeve',
  'right sleeve', 'hand', 'ball', 'glove', 'wrist', 'belt', 'pants', 'left shoe', 'right shoe'].map(id => [id, dOf(id)]))

const KIT = 0.78, TRIM = 0.82, SKIN = 0.58
const lum = h => { const c = [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16)); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] }
const light = h => /^#[0-9a-f]{6}$/i.test(h ?? '') && lum(h) > 150

// `box`: where the art is drawn in its wrap (the same box the <img> gets). Placed, not wrapped or scaled: the colour
// layer has to stay in the picture's own stacking context to screen over it.
export default function PitcherFigureOverlay({ build, logoDir = null, box = null }) {
  const chip = s => build?.[K[s]] ?? null
  const kit = chip('composure'), head = chip('control'), legs = chip('stamina')
  const c1 = kit?.teamColor ?? '#ffffff', c2 = kit?.teamColor2 ?? '#111111'
  const trim = light(c1) === light(c2) ? (light(c1) ? '#111111' : '#ffffff') : c2
  const tc = s => chip(s)?.teamColor ?? 'transparent', tc2 = s => chip(s)?.teamColor2 ?? 'transparent'
  const skin = s => (chip(s) ? warmSkin(chip(s).skinColor) : 'transparent')
  const part = (id, fill, opacity) => (fill && fill !== 'transparent' ? <path d={D[id]} fill={fill} opacity={opacity} /> : null)
  const dir = logoDir ?? '/logos/mlb/'
  return (
    <div className="player-qbfig player-pitfig" style={{ position: 'absolute', mixBlendMode: 'screen', zIndex: 6, pointerEvents: 'none', ...(box ? { inset: 'auto', ...box } : { inset: 0 }) }}>
      <svg viewBox={`0 0 ${PIT_FIG_W} ${PIT_FIG_H}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
        <defs>
          <clipPath id="pit-jersey"><path d={D.jersey} /></clipPath>
          <clipPath id="pit-cap"><path d={D.cap} /></clipPath>
        </defs>
        {/* STAMINA: the pants and the belt */}
        {legs && part('pants', '#e9e9e6', 0.7)}
        {legs && part('belt', tc('stamina'), KIT)}
        {/* COMPOSURE: the uniform */}
        {kit && part('jersey', c1, KIT)}
        {kit && part('left sleeve trim', trim, TRIM)}
        {kit && part('right sleeve trim', trim, TRIM)}
        {kit && part('collar', trim, TRIM)}
        {kit && part('cap', c1, KIT)}
        {kit && part('brim', c1, KIT)}
        {/* the arms, the glove, the shoes */}
        {part('left sleeve', tc2('velocity'), KIT)}
        {part('right sleeve', tc2('curveball'), KIT)}
        {part('wrist', skin('curveball'), SKIN)}
        {part('glove', tc('slider'), 0.6)}
        {part('hand', skin('fastball'), SKIN)}
        {part('left shoe', tc('changeup'), KIT)}
        {part('right shoe', tc('cutter'), KIT)}
        {/* CONTROL: his face and neck */}
        {part('face', skin('control'), SKIN)}
        {/* the chest: the place over the number, leaning with his shoulders, cut to the jersey */}
        {kit && (
          <g clipPath="url(#pit-jersey)">
            <g transform="rotate(9 566 610)">
              <FigureChestMarks chip={kit} place={String(kit.team ?? '')} x={566} y={668} size={104} id="pitf" />
            </g>
          </g>
        )}
        {/* the cap's logo, on the front of the crown above the brim */}
        {kit?.team && (
          <g clipPath="url(#pit-cap)" style={{ pointerEvents: 'none' }}>
            <image href={`${dir}${kit.team}.png`} x="-15" y="-15" width="30" height="30" transform="translate(585 333) rotate(-14) scale(.8, 1)" />
          </g>
        )}
      </svg>
    </div>
  )
}
