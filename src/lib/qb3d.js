import { lite } from './figRes'
// ── QB3D_LIVE: the build screen's quarterback, lit from the Blender model ─────────────────────────────────────
// The figure is painted exactly as before (QBFigureOverlay: helmet, chest, sleeves, skin, pants, socks, shoes,
// numbers, team marks). With this on, that paint goes over the model's unlit figure instead of the flat black
// picture, and the model's own light and shine are laid over it, so every build is lit the way the model is.
// The layers (public/qb3d/, 1244x1688, the same framing as /qb-silhouette.webp) are stacked in this order:
//   base   the unlit figure                                   (the picture the paint goes over)
//   shade  how much light each spot gets, up to full strength  (multiply)
//   lift   the extra where the key light is stronger than that (color-dodge)
//   shine  gloss: helmet, visor, shoes, ball                   (screen)
//   dim    the bare (unpainted) figure taken down to the old silhouette's near-black (multiply; QB3DDim cuts the
//          painted parts and the ball out of it)
//   hard   parts the paint never colours: cage, bumper, clips, laces, buckle
//   dim-*  black over each slot's parts until that slot is filled
// Dev server only: it is always off in the production build. Flip the line below to `true` to ship it.
export const QB3D_LIVE = true   // (live, owner 12-17)
export const QB3D = {
  base: lite('/qb3d/base.webp'),
  shade: lite('/qb3d/shade.webp'),
  lift: lite('/qb3d/lift.webp'),
  shine: lite('/qb3d/shine.webp'),
  hard: lite('/qb3d/hard.webp'),
}
// dim-<slot>.webp: black over the parts one trait slot colours. Each sits over the lit figure until its slot is
// filled, so a part with no colour yet is a dark silhouette, not a lit black uniform (owner 12-15)
export const QB3D_DIM = ['processing', 'size', 'arm', 'accuracy', 'legs']
