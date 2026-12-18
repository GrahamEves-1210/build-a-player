// ── FIG3D_LIVE: the build screen's RB, WR/TE, OL, DL, LB, DB and K figures, lit from their Blender models ────────────────────
// The same stack as the quarterback's (lib/qb3d.js), one folder of layers per figure in public/fig3d/<figure>/:
//   base   the unlit figure (the paint goes over it, cut to its outline)
//   shade  light on the figure (multiply)      lift  the key light's extra (color-dodge)      shine  gloss (screen)
//   dim-*  black over one trait slot's parts until that slot is filled; dim-ball over the ball until `ball` is
// `matte`: the dims carry their own strength and cancel most of the gloss on parts with no colour yet (scripts/fig3d/matte-dims.mjs)
// `dim` maps each dim layer to the build keys that clear it (WR and TE colour the arms from different traits).
// Dev server only: always off in the production build. Flip the line below to `true` to ship it.
import { lite } from './figRes'
export const FIG3D_LIVE = true   // (live, owner 12-17: "New player models" in the Dec 17 patch notes)
const self = ks => Object.fromEntries(ks.map(k => [k, [k]]))
export const FIG3D = {
  rb: { dir: '/fig3d/rb', matte: true, dim: self(['vision', 'size', 'strength', 'hands', 'carrying', 'speed', 'elusiveness']), ball: 'carrying' },
  wr: { dir: '/fig3d/wr', matte: true, dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },
  te: { dir: '/fig3d/te', matte: true, dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },   // the receiver's figure, built thicker
  // (ol: the facemask and face as they were before the 12-16 merge, owner 12-16 "looked better before": the live
  //  picture's own visor shown in the eye opening over the light. `visor` is [width, height, outline], `live` the picture.
  //  The drawn front in Visor3d.jsx (VISORS.ol, public/fig3d/ol/front.webp) is left unused)
  ol: { dir: '/fig3d/ol', matte: true, dim: self(['discipline', 'blitzPickup', 'size', 'length', 'passPro', 'anchor', 'runBlock', 'mobility']),
    live: '/ol-silhouette.webp', visor: [1184, 1718, 'M523 191Q560 191.5 600 191Q630 190 648 188.5Q660 186 700 173.5L711 168Q712 168 712 170L710 213Q708 226 696 235Q680 243 665 244.5Q630 247.5 600 247Q560 245 530 239.5L506 235Q503 234 504 231L520 193Q521 191 523 191Z'] },
  dl: { dir: '/fig3d/dl', matte: true, dim: self(['playRecognition', 'size', 'strength', 'finesseMoves', 'blockShed', 'powerMoves', 'bend', 'speed', 'getOff']) },
  lb: { dir: '/fig3d/lb', matte: true, dim: self(['playRecognition', 'leadership', 'size', 'power', 'blockShed', 'tackling', 'passRush', 'zoneInstincts', 'range']) },
  db: { dir: '/fig3d/db', matte: true, dim: { ...self(['size', 'press', 'hands', 'speed', 'fluidity', 'manCoverage', 'runSupport']), head: ['zoneIQ', 'playRecognition'] } },
  k: { dir: '/fig3d/k', matte: true, dim: self(['clutch', 'power', 'accuracy']), ball: 'accuracy' },
  bkt: { dir: '/fig3d/bkt', dim: self(['basketballIQ', 'clutch', 'size', 'speed', 'bounce']) },   // basketball, guards and bigs
  st: { dir: '/fig3d/st', dim: self(['basketballIQ', 'clutch', 'handles', 'speed', 'finishing', 'perimeterDefense']) },   // the striker (the build arrives under the basketball keys); his ball stays lit
  // the pitcher: his build arrives under the basketball keys (lib/baseballUi.js BASEBALL_AS_BUCKET.pit)
  pit: { dir: '/fig3d/pit', dim: self(['basketballIQ', 'clutch', 'size', 'handles', 'perimeterDefense', 'finishing', 'passing', 'jumpShot', 'speed']), ball: 'passing' },
}
// The overlays were tuned to sit over a photo on a screen blend, part-see-through. Over the unlit model the paint is
// the surface colour itself, so it goes on solid (faint touches such as lips and face shadow stay as they are).
// Black gear (socks, sleeves, gloves, cleats) is lifted to a near-black, so the model's light can draw its form;
// the face's helmet shadow (a part-see-through black) stays as it is.
const liftBlack = svg => svg.replace(/fill:#([0-9a-f]{6});([^"]*)/gi, (m, h, rest) => {
  const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
  if (Math.max(...c) >= 0x34 || /opacity:0\.(8[0-9]|[0-3])/.test(rest)) return m
  return `fill:rgb(${c.map(v => Math.round(30 + v * 0.5)).join(',')});${rest}`
})
// (the same lift for one colour drawn outside the paint SVG)
export const lift3d = hex => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex; const c = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); return Math.max(...c) >= 0x34 ? hex : `rgb(${c.map(v => Math.round(30 + v * 0.5)).join(',')})` }
export const paint3d = svg => liftBlack(svg)
  .replace(/opacity:0\.[4-9]\d*;/g, 'opacity:1;')
  .replace(/rgba\(255,\s*255,\s*255,\s*0\.\d+\)/g, 'rgb(236,236,236)')
export const mask3d = fig => fig ? { WebkitMaskImage: `url(${lite(`${fig.dir}/base.webp`)})`, maskImage: `url(${lite(`${fig.dir}/base.webp`)})` } : null
