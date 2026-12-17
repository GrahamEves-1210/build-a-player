// The team's mark on a football helmet: its letter mark (owner 12-17: "make all the helmet logos the 3 letter logos we
// have for the team"). An NFL team's is lib/letterMark.js (public/logos/letters/<CODE>.svg), a school's lib/collegeMark.js
// (public/logos/letters/college/<CODE>.svg). Every team wears it, the ones whose real helmet has no logo (CLE, CIN, LAR)
// too. The marks carry their own white keyline and dark edge, so they go on as drawn: no screen or multiply blend.
//   helmetMark(team)   the picture's address, or null for a code with no mark (an old era's club)
// The app and the clean build (APP_ART) leave the logo files out of their bundle, so there the address stays the
// team's logo path and the app's art swaps it for the same letter mark, drawn in place (lib/appArt.js gearDecal).
// Each mark sits centred on its 512 square, about 0.95 of it wide and 0.65 tall: it takes the logo's box as it was.
import { LETTER_TEAMS } from './letterMark.js'
import { APP_ART } from './platform'

export function helmetMark(team) {
  const t = String(team ?? '')
  const school = /^cfb\/([A-Za-z0-9&_-]{2,8})$/.exec(t)
  if (school) return APP_ART ? `/logos/${t}.png` : `/logos/letters/college/${school[1].toUpperCase()}.svg`
  if (!LETTER_TEAMS[t]) return null
  return APP_ART ? `/logos/${t}.png` : `/logos/letters/${t}.svg`
}
