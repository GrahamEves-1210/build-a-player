// A soccer club's place beside its crest (owner 12-02: "soccer clubs are harder to identify based on shield alone,
// keep full city or whatever next to them"). The crest carries the code, so the code is never repeated beside it:
// the club's town is, the same word its crest's ribbon and its shirt carry (lib/termMap.js CLUB, "Manchester (Red)").
// A nation is its flag and needs nothing. Outside the clean build the club's own name stands.
import { clubPlace } from './termMap'
import { CLEAN } from './platform'

// the short form, for a tight cell (a bracket's row, the score bug): a shared city's colour kept, the city cut the way
// the papers cut it ("Man. Red", like "Man Utd"), the one long town by its usual short form
const SHORT = { 'Mönchengladbach': "M'gladbach" }
const CUT = { Manchester: 'Man.', Istanbul: 'Ist.', Seville: 'Sev.' }
export function shortPlace(place) {
  const p = String(place ?? '')
  if (SHORT[p]) return SHORT[p]
  const m = /^(.+?) \((\w+)\)$/.exec(p)
  return m ? `${CUT[m[1]] ?? m[1]} ${m[2]}` : p
}

// name: the club's name (from its data, teamOf(...).name); short: the tight cell's form. null for nothing to show
export function clubWord(name, short = false) {
  if (!name) return null
  if (!CLEAN) return name
  const place = clubPlace(name) ?? name
  return short ? shortPlace(place) : place
}
