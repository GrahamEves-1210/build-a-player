// College archetypes: the build's archetype comes from the pro builders' ladders (utils/simulation.js,
// utils/bucketSimulation.js), which name NFL and NBA honours and pro words ("Pro Bowl Quarterback", "Franchise
// Back", "Heady Veteran"). A college player gets the college game's words: the conference team and the
// All-America team, never the Pro Bowl or a franchise, and no "veteran" on a freshman.
const RULES = [
  [/^Pro Bowl\b/, 'All-Conference'],
  [/^All-Pro\b/, 'All-American'],
  [/^Franchise Cornerstone$/, 'Program Cornerstone'],
  [/^Franchise\b/, 'All-American'],
  [/\bVeteran$/, 'Playmaker'],
]
export function collegeArchetype(name) {
  if (typeof name !== 'string') return name
  let out = name
  for (const [re, to] of RULES) out = out.replace(re, to)
  return out
}
// wraps a pro getArchetype*(ovr, build, types) for a college mode
export const collegeArch = fn => (...a) => collegeArchetype(fn(...a))
