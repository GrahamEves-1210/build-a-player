// ── FIG3D_LIVE: the build screen's RB, WR/TE, OL, DL, LB, DB and K figures, lit from their Blender models ────────────────────
// The same stack as the quarterback's (lib/qb3d.js), one folder of layers per figure in public/fig3d/<figure>/:
//   base   the unlit figure (the paint goes over it, cut to its outline)
//   shade  light on the figure (multiply)      lift  the key light's extra (color-dodge)      shine  gloss (screen)
//   dim-*  black over one trait slot's parts until that slot is filled; dim-ball over the ball until `ball` is
// `dim` maps each dim layer to the build keys that clear it (WR and TE colour the arms from different traits).
// Dev server only: always off in the production build. Flip the line below to `true` to ship it.
export const FIG3D_LIVE = !!import.meta.env?.DEV
const self = ks => Object.fromEntries(ks.map(k => [k, [k]]))
export const FIG3D = {
  rb: { dir: '/fig3d/rb', dim: self(['vision', 'size', 'strength', 'hands', 'carrying', 'speed', 'elusiveness']), ball: 'carrying' },
  wr: { dir: '/fig3d/wr', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },
  te: { dir: '/fig3d/te', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },   // the receiver's figure, built thicker
  ol: { dir: '/fig3d/ol', dim: self(['discipline', 'blitzPickup', 'size', 'length', 'passPro', 'anchor', 'runBlock', 'mobility']) },
  dl: { dir: '/fig3d/dl', dim: self(['playRecognition', 'size', 'strength', 'finesseMoves', 'blockShed', 'powerMoves', 'bend', 'speed', 'getOff']) },
  lb: { dir: '/fig3d/lb', dim: self(['playRecognition', 'leadership', 'size', 'power', 'blockShed', 'tackling', 'passRush', 'zoneInstincts', 'range']) },
  db: { dir: '/fig3d/db', dim: { ...self(['size', 'press', 'hands', 'speed', 'fluidity', 'manCoverage', 'runSupport']), head: ['zoneIQ', 'playRecognition'] } },
  k: { dir: '/fig3d/k', dim: self(['clutch', 'power', 'accuracy']), ball: 'accuracy' },
  bkt: { dir: '/fig3d/bkt', dim: self(['basketballIQ', 'clutch', 'size', 'speed', 'bounce']) },   // basketball, guards and bigs
  st: { dir: '/fig3d/st', dim: self(['basketballIQ', 'clutch', 'handles', 'speed', 'finishing', 'perimeterDefense']) },   // the striker (the build arrives under the basketball keys); his ball stays lit
  // the pitcher: his build arrives under the basketball keys (lib/baseballUi.js BASEBALL_AS_BUCKET.pit)
  pit: { dir: '/fig3d/pit', dim: self(['basketballIQ', 'clutch', 'size', 'handles', 'perimeterDefense', 'finishing', 'passing', 'jumpShot', 'speed']), ball: 'passing' },
}
// The overlays were tuned to sit over a photo on a screen blend, part-see-through. Over the unlit model the paint is
// the surface colour itself, so it goes on solid (faint touches such as lips and face shadow stay as they are).
export const paint3d = svg => svg
  .replace(/opacity:0\.[4-9]\d*;/g, 'opacity:1;')
  .replace(/rgba\(255,\s*255,\s*255,\s*0\.\d+\)/g, 'rgb(236,236,236)')
export const mask3d = fig => fig ? { WebkitMaskImage: `url(${fig.dir}/base.webp)`, maskImage: `url(${fig.dir}/base.webp)` } : null
