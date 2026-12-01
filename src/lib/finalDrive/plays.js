// Final Drive's pass game: who's out there, the route each one runs, and which call that throw is.
// A throw is a depth (quick / intermediate / deep) to a side; the call it grades as is the nearest of the 27.
import { rngOf, rollPlay, defPosterior, drawDef } from './engine'

// routes: depth class, where it ends up (side: the receiver's own side), and the booth's word for it
export const ROUTES = {
  go: { cls: 'deep', at: 'side', label: 'Go' },
  post: { cls: 'deep', at: 'middle', label: 'Post' },
  corner: { cls: 'deep', at: 'side', label: 'Corner' },
  seam: { cls: 'deep', at: 'middle', label: 'Seam' },
  wheel: { cls: 'deep', at: 'side', label: 'Wheel' },
  dig: { cls: 'mid', at: 'middle', label: 'Dig' },
  cross: { cls: 'mid', at: 'middle', label: 'Crosser' },
  comeback: { cls: 'mid', at: 'side', label: 'Comeback' },
  out: { cls: 'quick', at: 'side', label: 'Quick out' },
  slant: { cls: 'quick', at: 'middle', label: 'Slant' },
  hitch: { cls: 'quick', at: 'side', label: 'Hitch' },
  flat: { cls: 'quick', at: 'side', label: 'Flat' },
  angle: { cls: 'quick', at: 'middle', label: 'Angle' },
}
const TREE = { WR: ['go', 'post', 'dig', 'comeback', 'out', 'slant', 'hitch'], TE: ['seam', 'dig', 'cross', 'out', 'flat', 'corner'], RB: ['flat', 'angle', 'wheel'] }
const START = [['go', 'dig', 'hitch'], ['slant', 'comeback', 'post'], ['dig', 'seam', 'flat'], ['hitch', 'cross', 'out'], ['flat', 'angle', 'wheel']]

// the five eligible men for team 0 from the real game: two outside receivers, the tight end or slot, a fourth, the back
export function lineup(drive) {
  const rec = drive.rec.slice(0, 4)
  const out = rec.map((p, i) => ({ id: `r${i}`, name: p.name, pos: p.pos === 'TE' ? 'TE' : 'WR', side: i === 0 ? 'strong' : i === 1 ? 'weak' : i === 2 ? 'strong' : 'weak' }))
  out.push({ id: 'rb', name: drive.rb || 'The back', pos: 'RB', side: 'weak' })
  return out.map((p, i) => ({ ...p, route: (TREE[p.pos].includes(START[i]?.[0]) ? START[i][0] : TREE[p.pos][0]) }))
}
export const nextRoute = p => { const t = TREE[p.pos]; return t[(t.indexOf(p.route) + 1) % t.length] }

// the throw to this man on this route, with play-action or a bootleg
export function throwOf(p, { pa = false, roll = false } = {}) {
  const R = ROUTES[p.route]
  const loc = R.at === 'middle' ? 'middle' : p.side === 'strong' ? 'right' : 'left'
  return { cls: R.cls, loc, pa, roll }
}
// the nearest of the 27 calls (what the throw is graded as)
export function callOfThrow(t, side) {
  if (t.cls === 'deep') return t.pa ? 'pa_deep' : t.loc === 'middle' ? 'deep_middle' : t.loc === 'right' ? 'deep_strong' : 'deep_weak'
  if (t.roll) return t.loc === 'left' ? 'roll_weak' : 'roll_strong'
  if (t.pa) return 'pa_short'
  if (t.cls === 'mid') return t.loc === 'middle' ? 'pa_short' : t.loc === 'right' ? 'roll_strong' : 'roll_weak'
  return t.loc === 'middle' ? 'quick_middle' : t.loc === 'right' ? 'quick_strong' : 'quick_weak'
}

// the odds on a throw against what the look says the defense is in: caught %, yards a play, picked %, and how often
// the snap never gets a throw off (sacks, scrambles, throwaways)
export function throwOdds(s, call, route, q, n = 360, seed = 77) {
  const post = s.look ? defPosterior(s, s.look) : { blitz: 1 / 3, load: 1 / 3, soft: 1 / 3 }
  let att = 0, comp = 0, yards = 0, int = 0, other = 0
  const r = rngOf(seed)
  for (let i = 0; i < n; i++) {
    const def = drawDef(post, r)
    const p = rollPlay(call, s, def, q, r, false, route)
    if (p.kind === 'sack' || p.kind === 'scramble' || (p.kind === 'pass' && p.away)) { other++; yards += p.y || 0; continue }
    att++
    if (p.kind === 'int') int++
    else if (p.comp) { comp++; yards += Math.min(p.y, s.yl) }
  }
  return { caught: att ? comp / att : 0, ypp: yards / n, picked: att ? int / att : 0, other: other / n }
}

// "the open man": the quarterback reads the coverage and takes the best throw there; a sharper reader picks it more
// often (q.read). Returns the man.
export function openMan(s, men, def, q, r) {
  const want = def === 'blitz' ? ['quick'] : def === 'soft' ? ['quick', 'mid'] : ['mid', 'deep', 'quick']
  const good = men.filter(p => want.includes(ROUTES[p.route].cls))
  if (good.length && r() < q.read) return good[Math.floor(r() * good.length)]
  return men[Math.floor(r() * men.length)]
}
