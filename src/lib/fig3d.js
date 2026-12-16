// ── FIG3D_LIVE: the build screen's RB, WR/TE, OL, DL, LB, DB and K figures, lit from their Blender models ────────────────────
// The same stack as the quarterback's (lib/qb3d.js), one folder of layers per figure in public/fig3d/<figure>/:
//   base   the unlit figure (the paint goes over it, cut to its outline)
//   shade  light on the figure (multiply)      lift  the key light's extra (color-dodge)      shine  gloss (screen)
//   dim-*  black over one trait slot's parts until that slot is filled; dim-ball over the ball until `ball` is
// `dim` maps each dim layer to the build keys that clear it (WR and TE colour the arms from different traits).
// `visor` is the helmet's eye opening, [picture width, picture height, path]: the live figure shows it flat and dark
// (the picture's own tinted visor), where the model's gloss and the face modelled behind it made a shiny, lumpy plate
// (owner 12-15). Drawn flat over the light, cut by the cage's bars, so the opening reads as it does on the live figure.
// Dev server only: always off in the production build. Flip the line below to `true` to ship it.
export const FIG3D_LIVE = !!import.meta.env?.DEV
const self = ks => Object.fromEntries(ks.map(k => [k, [k]]))
export const FIG3D = {
  rb: { dir: '/fig3d/rb', dim: self(['vision', 'size', 'strength', 'hands', 'carrying', 'speed', 'elusiveness']), ball: 'carrying',
    visor: [1148, 1730, 'M372 177L480 173L584 170L578 234Q540 246 480 248Q420 247 376 239Z'] },
  wr: { dir: '/fig3d/wr', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },
  te: { dir: '/fig3d/te', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands' },   // the receiver's figure, built thicker
  ol: { dir: '/fig3d/ol', dim: self(['discipline', 'blitzPickup', 'size', 'length', 'passPro', 'anchor', 'runBlock', 'mobility']),
    visor: [1184, 1718, 'M519 191L600 190L680 184L712 178L712 232Q690 243 640 246Q560 242 502 232Z'] },
  dl: { dir: '/fig3d/dl', dim: self(['playRecognition', 'size', 'strength', 'finesseMoves', 'blockShed', 'powerMoves', 'bend', 'speed', 'getOff']),
    visor: [1140, 1870, 'M572 234L690 237L792 232L794 284Q760 299 700 303Q630 301 572 284Z'] },
  lb: { dir: '/fig3d/lb', dim: self(['playRecognition', 'leadership', 'size', 'power', 'blockShed', 'tackling', 'passRush', 'zoneInstincts', 'range']),
    visor: [1200, 1512, 'M573 149L700 151L752 147L752 190Q722 203 680 207Q625 207 573 195Z'] },
  db: { dir: '/fig3d/db', dim: { ...self(['size', 'press', 'hands', 'speed', 'fluidity', 'manCoverage', 'runSupport']), head: ['zoneIQ', 'playRecognition'] },
    // (the two panes the paint calls face and face2, src/assets/db-figure-color.svg)
    visor: [479, 1028, 'M351 161.5L352.5 155.5L355 144.5L356 131L359 118L345.5 117L322 115.5L288.5 113.5V120V129L288 151V153.5L297.5 155.5L306 157.5L310.5 158.5L319.5 159.5L334.5 161L351 161.5Z M285 113L284 150.5H278L274 146.5L269.5 141L267.5 113H285Z'] },
  k: { dir: '/fig3d/k', dim: self(['clutch', 'power', 'accuracy']), ball: 'accuracy',
    visor: [1200, 1314, 'M525 160L600 160L678 157L678 178Q664 195 641 205Q600 211 567 206Q538 198 517 187Z'] },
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
