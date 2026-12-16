// ── FIG3D_LIVE: the build screen's RB, WR/TE, OL, DL, LB, DB and K figures, lit from their Blender models ────────────────────
// The same stack as the quarterback's (lib/qb3d.js), one folder of layers per figure in public/fig3d/<figure>/:
//   base   the unlit figure (the paint goes over it, cut to its outline)
//   shade  light on the figure (multiply)      lift  the key light's extra (color-dodge)      shine  gloss (screen)
//   dim-*  black over one trait slot's parts until that slot is filled; dim-ball over the ball until `ball` is
// `dim` maps each dim layer to the build keys that clear it (WR and TE colour the arms from different traits).
// `visor` is the helmet's eye opening, [width, height, outline] (the outline drawn in a box of that size laid over the
// figure: the layers' pixels, or the paint's where the pane is the paint's own), and `live` the live figure's picture. The live figure shows the picture's own tinted visor there: dark, with the picture's soft shade across it,
// the cage's bars crossing in front of it. The model put gloss and the face behind the mask in that spot, which read as a
// shiny, lumpy plate (owner 12-15). So inside the opening the live picture itself is shown over the model's light:
// the same visor, shade and bars as live, to the opening's own outline (it follows the bars that frame it).
// (`liveDim`: where the live figure draws its picture darker than the file, the same here; `veil`: the paint's own
// dark pane over the opening, where the live figure has one.)
// Dev server only: always off in the production build. Flip the line below to `true` to ship it.
export const FIG3D_LIVE = !!import.meta.env?.DEV
const self = ks => Object.fromEntries(ks.map(k => [k, [k]]))
export const FIG3D = {
  rb: { dir: '/fig3d/rb', dim: self(['vision', 'size', 'strength', 'hands', 'carrying', 'speed', 'elusiveness']), ball: 'carrying',
    live: '/rb-silhouette.webp', visor: [1148, 1730, 'M373 178L480 175L585 172Q586 173 586 175L586 229Q586 232 583 233Q545 245 520 246.5Q480 248.5 440 247Q400 244 378 237Q375 236 375 233L372 181Q372 178 373 178Z'] },
  wr: { dir: '/fig3d/wr', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands',
    // (the pane the paint calls face4, src/assets/wr-figure-color.svg)
    live: '/wr-silhouette.png', visor: [568, 975, 'M271.355 215.35L260.855 212.85L252.355 211.85L239.855 209.85L233.355 209.35L235.855 204.35L237.855 197.85L245.855 197.35L260.855 197.85L269.355 200.85L263.355 208.35V209.35L267.355 210.85L273.855 204.35L278.855 207.35L281.855 217.35L271.355 215.35Z'] },
  te: { dir: '/fig3d/te', dim: { ...self(['awareness', 'size', 'hands', 'speed', 'routeRunning']), arms: ['afterCatch', 'strength'] }, ball: 'hands',   // the receiver's figure, built thicker
    // (the pane the paint calls face4, src/assets/te-figure-color.svg)
    live: '/wr-silhouette.png', visor: [568, 975, 'M271.5 215.5L269.5 215.0L267.5 214.4L265.4 213.9L263.4 213.4L261.4 212.9L259.3 212.6L257.3 212.3L255.2 212.1L253.2 211.8L251.1 211.5L249.0 211.1L247.0 210.7L244.9 210.3L242.8 209.9L240.7 209.5L238.5 209.0L236.4 208.7L234.2 208.3L232.1 207.9L232.1 206.7L233.0 205.2L233.9 203.6L234.5 202.0L235.2 200.3L235.9 198.5L237.4 197.6L239.6 197.5L241.7 197.3L243.9 197.2L246.0 197.1L248.1 197.2L250.2 197.3L252.3 197.3L254.3 197.4L256.4 197.5L258.4 197.6L260.5 197.7L262.4 198.4L264.4 199.0L266.3 199.7L268.3 200.4L268.6 201.6L267.3 203.2L266.0 204.7L264.7 206.3L263.4 207.8L263.5 209.4L265.4 210.2L267.4 210.7L268.8 209.3L270.3 207.9L271.7 206.5L273.1 205.1L274.7 204.9L276.5 206.0L278.2 207.1L279.4 208.6L280.0 210.6L280.6 212.5L281.2 214.5L281.9 216.4L281.6 217.6L279.6 217.2L277.6 216.7L275.6 216.3L273.6 215.9L271.5 215.5Z'] },
  ol: { dir: '/fig3d/ol', dim: self(['discipline', 'blitzPickup', 'size', 'length', 'passPro', 'anchor', 'runBlock', 'mobility']),
    live: '/ol-silhouette.webp', visor: [1184, 1718, 'M523 191Q560 191.5 600 191Q630 190 648 188.5Q660 186 700 173.5L711 168Q712 168 712 170L710 213Q708 226 696 235Q680 243 665 244.5Q630 247.5 600 247Q560 245 530 239.5L506 235Q503 234 504 231L520 193Q521 191 523 191Z'] },
  dl: { dir: '/fig3d/dl', dim: self(['playRecognition', 'size', 'strength', 'finesseMoves', 'blockShed', 'powerMoves', 'bend', 'speed', 'getOff']),
    live: '/dl-silhouette.webp', visor: [1140, 1870, 'M565 227Q600 230.5 650 233L690 231.5Q740 227 780 220L799 216Q801 216 802 218L812 264Q812 268 809 271Q795 287 760 297.5Q720 304 680 304.5Q640 301 608 294.5L562 280Q559 279 559 276L563 229Q563 227 565 227Z'] },
  lb: { dir: '/fig3d/lb', dim: self(['playRecognition', 'leadership', 'size', 'power', 'blockShed', 'tackling', 'passRush', 'zoneInstincts', 'range']),
    live: '/lb-silhouette.webp', visor: [1200, 1512, 'M568 140Q600 142.5 645 146L700 150L750 153Q752 153 752.5 155L757 186Q757 190 753 192Q740 197 725 199.5Q700 204 660 205.5Q640 204 600 194.5Q580 189 571 181L561 173Q559 171 560 168L565 142Q566 140 568 140Z'] },
  db: { dir: '/fig3d/db', dim: { ...self(['size', 'press', 'hands', 'speed', 'fluidity', 'manCoverage', 'runSupport']), head: ['zoneIQ', 'playRecognition'] },
    // (the live DB picture is drawn at brightness(0.35), Silhouette.jsx, and its paint lays the dark panes it calls
    // face and face2 over the opening, DBFigureOverlay.jsx: measured on the live figure, about 0.6 of #0d0d0d)
    liveDim: 0.35, veil: 0.6,
    live: '/db-silhouette.png', visor: [958, 2056, 'M537 226L577 227L644 231L691 234L716 236Q718 236 718 238L712 262L710 289L705 311L703 321Q702 323 700 323L669 322L639 319L621 317L612 315L595 311L576 307L568 301L556 301L548 293L540 284Q539 282 539 280L535 228Q535 226 537 226Z'] },
  k: { dir: '/fig3d/k', dim: self(['clutch', 'power', 'accuracy']), ball: 'accuracy',
    live: '/k-silhouette.webp', visor: [1200, 1314, 'M529 159Q565 162 600 163Q640 161 668 155Q672 158 673 163L678 176Q670 194 650 201Q625 208 600 208Q572 206 547 198Q531 191 522 184Q520 181 521 178L526 162Q527 159 529 159Z'] },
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
