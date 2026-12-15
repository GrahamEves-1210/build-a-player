// SIXTY FEET: a pitcher card's real arsenal, five pitches. Extends lib/mg/baseballModel.js arsenalOf (which folds the
// curve and the cutter into the slider, for the mini games) so every graded pitch has its own shape:
//   FB  mph lerp(89.5, 99.5, VEL); ride and arm-side run from Fastball
//   SL  8 to 10.5 under the fastball (the better one sits closer to it), glove-side sweep from Slider
//   CB  12 to 16 under, the 12-6 drop (M.y −0.20 to −0.40) from Curveball
//   CH  7 to 11 under (the better one has the bigger gap), arm-side fade and drop from Changeup
//   CT  3 to 5 under, a short glove-side cut (0.04 to 0.10) from Cutter
// Each pitch's stuff q (0-1) is its own grade / 11. A pitch slot left empty (null) is a pitch he doesn't throw; every
// pitcher throws a fastball; one with no secondary pitch at all gets a show-me changeup at C− (tune SHOW_ME).
// Pure: no DOM, no randomness.
import { clamp, lerp } from '../mg/kit.js'
import { PITCH_TRAIT, SHOW_ME, g01 } from './tune.js'

// pit: { velocity, fastball, slider, curveball, changeup, cutter, control, stamina, composure } as 0-11 grades (a pitch
// he doesn't throw: null). throws 'R' | 'L'.
// Returns { hand, throws, keys: ['FB', ...the ones he throws], FB: { mph, M: {x, y}, A, q, grade }, SL?, CB?, CH?, CT?,
//           control, composure, stamina (0-1), gb (his sink, 0.3-0.7, as arsenalOf) }
export function arsenalOf5(pit, throws = 'R') {
  const arm = throws === 'L' ? 1 : -1
  const vel = g01(pit?.velocity ?? 3), fbq = g01(pit?.fastball ?? 3)
  const fb = lerp(89.5, 99.5, vel)
  const out = {
    hand: throws === 'L' ? -1 : 1, throws, keys: ['FB'],
    FB: { mph: fb, M: { x: arm * lerp(0.05, 0.19, fbq), y: lerp(0, 0.12, fbq) }, A: 0.1, q: vel * 0.6 + fbq * 0.4, grade: pit?.fastball ?? 3 },
    control: g01(pit?.control ?? 3), composure: g01(pit?.composure ?? 3), stamina: g01(pit?.stamina ?? 3),
    gb: 0.5 + 0.4 * (fbq - 0.5),
  }
  const grade = k => { const v = pit?.[PITCH_TRAIT[k]]; return v == null || !Number.isFinite(Number(v)) ? null : clamp(Number(v), 0, 11) }
  const shape = {
    SL: q => ({ mph: fb - lerp(10.5, 8, q), M: { x: -arm * lerp(0.12, 0.38, q), y: -lerp(0.06, 0.18, q) }, A: 0.14 }),
    CB: q => ({ mph: fb - lerp(16, 12, q), M: { x: -arm * lerp(0.04, 0.12, q), y: -lerp(0.2, 0.4, q) }, A: 0.22 }),
    CH: q => ({ mph: fb - lerp(7, 11, q), M: { x: arm * lerp(0.07, 0.21, q), y: -lerp(0.14, 0.3, q) }, A: 0.17 }),
    CT: q => ({ mph: fb - lerp(5, 3, q), M: { x: -arm * lerp(0.04, 0.1, q), y: lerp(0, 0.03, q) }, A: 0.11 }),
  }
  for (const k of ['SL', 'CB', 'CH', 'CT']) {
    const v = grade(k)
    if (v == null) continue
    const q = v / 11
    out[k] = { ...shape[k](q), q, grade: v }
    out.keys.push(k)
  }
  if (out.keys.length === 1) {
    const q = SHOW_ME / 11
    out.CH = { ...shape.CH(q), q, grade: SHOW_ME, showMe: true }
    out.keys.push('CH')
  }
  return out
}
