import svgRaw from '../assets/pit-figure-color.svg?raw'
import { warmSkin } from '../utils/footballSkin'
import FigureChestMarks from './FigureChestMarks'
import { BASEBALL_AS_BUCKET } from '../lib/baseballUi'
import { mask3d } from '../lib/fig3d'
import Fig3DLayers from './Fig3DLayers'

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
// The lit figure's skin (below). MLB's sampled tones all sit in a narrow, bright band (the headshots are evenly lit:
// the deepest is about 105 of 255, the lightest about 180), so the deeper ones are taken down further than soccer's.
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export function pitSkin(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) hex = '#b98a6e'
  const c = hexRgb(hex), k = 0.64 + 0.38 * Math.max(0, Math.min(1, (lum(hex) - 105) / 45))
  return `#${[c[0] * k + 3, c[1] * k, c[2] * k].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
}
// tight-curled hair under the cap: the deeper sampled tones (the same narrow band: Bradley 126, Valdez 116)
const pitCurly = chip => /^#[0-9a-f]{6}$/i.test(chip?.skinColor ?? '') && lum(chip.skinColor) < 135
const HAIR_TONE = '#3b2d24'
// the eye's lines: the skin's own tone taken well down
const eyeTone = tone => { const c = hexRgb(tone); return `rgb(${Math.round(c[0] * 0.26)},${Math.round(c[1] * 0.2)},${Math.round(c[2] * 0.18)})` }
// the art in grey, as a multiplier, at 0 .2 .4 .6 .8 1: its black lines and the brim's shadow darken the tone, its
// lights leave it as it is
const ART_SHADE = '0.5 0.8 0.96 1 1 1', BALL_SHADE = '0.3 0.62 0.86 0.97 1 1', HAIR_SHADE = '0.3 0.7 1 1 1 1'
// the ball in the hand, by eye off the art: its round, less the fingertip over its top and the fingers under it
const BALL_3D = 'M210 372A23 23 0 0 1 237.5 354.6L238 362.5L252 363.5A23 23 0 0 1 250 391L214 391A23 23 0 0 1 210 372Z'

const lum = h => { const c = [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16)); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] }
const light = h => /^#[0-9a-f]{6}$/i.test(h ?? '') && lum(h) > 150

// `box`: where the art is drawn in its wrap (the same box the <img> gets). Placed, not wrapped or scaled: the colour
// layer has to stay in the picture's own stacking context to screen over it.
// `fig3d` (lib/fig3d.js, dev only): the figure lit from its model. The model's unlit figure stands in for the art, the
// paint goes on it solid and cut to its outline, and the light layers go over both, all in the art's box.
export default function PitcherFigureOverlay({ build, logoDir = null, box = null, fig3d = null }) {
  const chip = s => build?.[K[s]] ?? null
  const kit = chip('composure'), head = chip('control'), legs = chip('stamina')
  const c1 = kit?.teamColor ?? '#ffffff', c2 = kit?.teamColor2 ?? '#111111'
  const trim = light(c1) === light(c2) ? (light(c1) ? '#111111' : '#ffffff') : c2
  const tc = s => chip(s)?.teamColor ?? 'transparent', tc2 = s => chip(s)?.teamColor2 ?? 'transparent'
  const skin = s => (chip(s) ? warmSkin(chip(s).skinColor) : 'transparent')
  const part = (id, fill, opacity) => (fill && fill !== 'transparent' ? <path d={D[id]} fill={fill} opacity={fig3d ? 1 : opacity} /> : null)
  const curl = !!head && pitCurly(head)
  const dir = logoDir ?? '/logos/mlb/'
  const place = box ? { inset: 'auto', ...box } : { inset: 0 }
  const paint = (
    <div className={`player-qbfig player-pitfig${fig3d ? ' player-fig3d' : ''}`} style={fig3d
      ? { position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', ...mask3d(fig3d), WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }
      : { position: 'absolute', mixBlendMode: 'screen', zIndex: 6, pointerEvents: 'none', ...place }}>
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
        {!fig3d && part('wrist', skin('curveball'), SKIN)}
        {part('glove', tc('slider'), 0.6)}
        {!fig3d && part('hand', skin('fastball'), SKIN)}
        {part('left shoe', tc('changeup'), KIT)}
        {part('right shoe', tc('cutter'), KIT)}
        {/* CONTROL: his face and neck */}
        {!fig3d && part('face', skin('control'), SKIN)}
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
            <image href={`${dir}${kit.team}.png`} {...(fig3d ? { x: -22, y: -22, width: 44, height: 44 } : { x: -15, y: -15, width: 30, height: 30 })} transform={fig3d ? "translate(583 331) rotate(-14) scale(.8, 1)" : "translate(585 333) rotate(-14) scale(.8, 1)"} />
          </g>
        )}
      </svg>
    </div>
  )
  if (!fig3d) return paint
  return (
    <div style={{ position: 'absolute', zIndex: 6, pointerEvents: 'none', isolation: 'isolate', ...place }}>
      <img src={`${fig3d.dir}/base.webp`} alt="" className="qb3d-l fig3d-base" style={{ objectFit: 'fill' }} draggable={false} />
      {paint}
      <Fig3DLayers fig={fig3d} build={build} />
      {/* The skin, the hair and the ball keep the art's own drawing, above the model's light (the model has no
          features, knuckles or seams to give them). Each is the player's own flat tone with the art's light and shade
          multiplied over it (ART_SHADE): a screen over the art's near-black could only wash every tone out to the
          same pale one (owner 12-16: a Black pitcher did not read as Black). */}
      {(head || chip('fastball') || chip('curveball')) && (
        <svg viewBox={`0 0 ${PIT_FIG_W} ${PIT_FIG_H}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 4, isolation: 'isolate' }} aria-hidden="true">
          <defs>
            <clipPath id="pit-face3d"><path d={D.face} /></clipPath>
            <clipPath id="pit-hair3d"><path d={D.hair} /></clipPath>
            <clipPath id="pit-hand3d"><path d={D.hand} /><path d={D.ball} /></clipPath>
            <clipPath id="pit-wrist3d"><path d={D.wrist} /></clipPath>
            <clipPath id="pit-ball3d"><path d={BALL_3D} /></clipPath>
            {[['pit-sh', ART_SHADE, 0.5], ['pit-sh-ball', BALL_SHADE, 0.4], ['pit-sh-hair', HAIR_SHADE, curl ? 3 : 0.7]].map(([id, table, blur]) => (
              <filter key={id} id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
                <feColorMatrix type="saturate" values="0" />
                <feGaussianBlur stdDeviation={blur} />
                <feComponentTransfer>{['R', 'G', 'B'].map(c => { const F = `feFunc${c}`; return <F key={c} type="table" tableValues={table} /> })}</feComponentTransfer>
              </filter>
            ))}
            {/* tight curls: a fine, even grain of small coils over the hair's tone (as on the striker) */}
            <filter id="pit-curl" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.5" result="hiA" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 3 0 0 -1.45" result="loA" />
              <feFlood floodColor="#070505" /><feComposite in2="loA" operator="in" result="lo" />
              <feFlood floodColor="#3a2c23" /><feComposite in2="hiA" operator="in" result="hi" />
              <feMerge result="m"><feMergeNode in="lo" /><feMergeNode in="hi" /></feMerge>
              <feGaussianBlur in="m" stdDeviation="0.35" />
            </filter>
          </defs>
          {[head && ['pit-face3d', pitSkin(head.skinColor), 'pit-sh'], head && ['pit-hair3d', HAIR_TONE, 'pit-sh-hair'],
            chip('fastball') && ['pit-hand3d', pitSkin(chip('fastball').skinColor), 'pit-sh'],
            chip('curveball') && ['pit-wrist3d', pitSkin(chip('curveball').skinColor), 'pit-sh'],
            chip('fastball') && ['pit-ball3d', '#f1efe8', 'pit-sh-ball']].filter(Boolean).map(([clip, tone, sh]) => (
            <g key={clip} clipPath={`url(#${clip})`} style={{ isolation: 'isolate' }}>
              <rect width={PIT_FIG_W} height={PIT_FIG_H} fill={tone} />
              <image href="/pitcher-silhouette.png" x="0" y="0" width={PIT_FIG_W} height={PIT_FIG_H} preserveAspectRatio="none" filter={`url(#${sh})`} style={{ mixBlendMode: 'multiply' }} />
              {/* his eye and brow, under the brim (the art's are lost in its shadow) */}
              {clip === 'pit-face3d' && (<g fill="none" strokeLinecap="round" stroke={eyeTone(tone)}>
                <path d="M601.5 359.6Q609 356.6 619.5 358.6" strokeWidth="2.1" opacity=".8" />
                <path d="M604.6 364.6Q610.6 361.4 618.4 363.6" strokeWidth="1.3" />
                <ellipse cx="612.6" cy="364.9" rx="2.3" ry="1.8" fill={eyeTone(tone)} stroke="none" />
                <path d="M606 366.9Q611.5 368.3 617 366.6" strokeWidth=".6" opacity=".5" />
              </g>)}
              {clip === 'pit-hair3d' && curl && <rect width={PIT_FIG_W} height={PIT_FIG_H} filter="url(#pit-curl)" />}
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
