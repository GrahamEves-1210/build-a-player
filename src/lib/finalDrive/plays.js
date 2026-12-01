// 2min Drill's pass game: who's out there, the route each one runs, and which call that throw is.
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
  stick: { cls: 'quick', at: 'side', label: 'Stick' },
  drag: { cls: 'quick', at: 'middle', label: 'Drag' },
  flat: { cls: 'quick', at: 'side', label: 'Flat' },
  angle: { cls: 'quick', at: 'middle', label: 'Angle' },
}
const TREE = {
  WR: ['go', 'post', 'corner', 'seam', 'dig', 'comeback', 'out', 'slant', 'hitch', 'drag'],
  TE: ['seam', 'corner', 'dig', 'cross', 'stick', 'drag', 'out', 'flat'],
  RB: ['flat', 'angle', 'wheel'],
}
const BASE_SIDE = ['strong', 'weak', 'strong', 'weak', 'weak']

// the five eligible men for team 0 from the real game: two outside receivers, the tight end or slot, a fourth, the back
export function lineup(drive) {
  const rec = drive.rec.slice(0, 4)
  const out = rec.map((p, i) => ({ id: `r${i}`, name: p.name, pos: p.pos === 'TE' ? 'TE' : 'WR', side: BASE_SIDE[i] }))
  out.push({ id: 'rb', name: drive.rb || 'The back', pos: 'RB', side: 'weak' })
  return out.map(p => ({ ...p, route: TREE[p.pos][0] }))
}

// ── the concept the pass game opens with on a snap ───────────────────────────────────────────────────────────────
// The way a coordinator dials it up: for each situation a short menu of what real play-callers use there (3rd & 6:
// mesh, stick, smash, spacing), weighted by the defense's look (a blitz look: the ball out fast; a two-deep shell:
// the zone beaters; a loaded box: the shots behind it), run to a side (flood, sideline, smash, stick and spacing go
// to the field, away from the hash) and now and then from trips. Each concept gives a route per man: the play
// side's outside and inside men, the away side's, the third man in trips, and the back with the side he releases to
// (a flood's flat goes to the flooded side). Seeded by the drive and the snap: the same snap opens the same way, the
// next one (or the same down on another drive) can open with another sensible call. Any route can still be tapped.
const C = (name, play, away, back, trips = null) => ({ name, play, away, back, trips })
const CONCEPTS = {
  slantflat: C('Slant-flat', [['slant'], ['flat', 'out', 'drag']], [['slant', 'hitch'], ['stick', 'hitch', 'drag']], { r: ['angle', 'flat'], to: 'away' }),
  stick: C('Stick', [['go'], ['stick', 'hitch']], [['slant', 'hitch'], ['drag', 'slant']], { r: ['flat'], to: 'play' }, ['flat', 'out']),
  mesh: C('Mesh', [['corner', 'go'], ['drag', 'cross']], [['go', 'corner'], ['drag', 'cross']], { r: ['flat'], to: 'play' }),
  smash: C('Smash', [['hitch'], ['corner']], [['hitch'], ['corner']], { r: ['angle', 'flat'], to: 'away' }),
  spacing: C('Spacing', [['hitch'], ['stick', 'hitch']], [['hitch'], ['out', 'flat']], { r: ['flat'], to: 'play' }, ['flat', 'out']),
  fadeslant: C('Fade-slant', [['go'], ['slant']], [['go'], ['slant', 'flat']], { r: ['flat'], to: 'away' }),
  drive: C('Drive', [['dig'], ['drag', 'cross']], [['go'], ['seam', 'dig']], { r: ['flat'], to: 'away' }),
  dagger: C('Dagger', [['dig'], ['seam']], [['post', 'go'], ['drag', 'cross']], { r: ['angle', 'flat'], to: 'away' }),
  levels: C('Levels', [['dig', 'comeback'], ['drag', 'slant']], [['slant', 'hitch'], ['hitch', 'out', 'flat']], { r: ['flat', 'angle'], to: 'away' }),
  flood: C('Flood', [['go'], ['comeback', 'corner', 'out']], [['post', 'dig'], ['drag', 'cross', 'hitch']], { r: ['flat'], to: 'play' }, ['out', 'flat']),
  verts: C('Four verticals', [['go'], ['seam', 'go']], [['go'], ['seam', 'go']], { r: ['angle', 'flat'], to: 'away' }, ['seam', 'go']),
  mills: C('Post-dig', [['post'], ['dig']], [['go'], ['seam']], { r: ['angle'], to: 'away' }),
  sideline: C('Sideline', [['comeback', 'out'], ['out', 'corner']], [['out', 'comeback'], ['out', 'flat']], { r: ['flat', 'wheel'], to: 'play' }),
}
// [concept, weight] a situation at a time
function menuOf(s) {
  const behind = s.score[0] - s.score[1] <= 0
  if (s.yl <= 5) return [['fadeslant', 3], ['slantflat', 2], ['stick', 2], ['mesh', 1]]
  if (s.ytg <= 2 || (s.down >= 3 && s.ytg <= 3)) return [['slantflat', 3], ['stick', 3], ['mesh', 2], ['spacing', 2]]
  if (s.yl <= 14) return [['fadeslant', 2], ['smash', 3], ['stick', 2], ['mesh', 2]]
  if (s.ytg >= 15 || (behind && s.t <= 35 && s.yl > 45)) return [['verts', 3], ['mills', 2], ['dagger', 2], ['flood', 1]]
  if (behind && s.t <= 75 && s.to[0] === 0) return [['sideline', 4], ['smash', 2], ['flood', 2]]
  if (s.down === 1) return [['dagger', 2], ['levels', 2], ['drive', 2], ['flood', 2], ['smash', 1]]
  if (s.ytg <= 7) return s.down >= 3 ? [['mesh', 3], ['stick', 3], ['smash', 2], ['spacing', 2]] : [['levels', 2], ['drive', 2], ['smash', 2], ['stick', 2]]
  return [['flood', 3], ['dagger', 2], ['levels', 2], ['drive', 2]]
}
const LOOK_W = {
  blitz: { slantflat: 2.2, mesh: 1.8, stick: 1.6, fadeslant: 1.4, verts: 0.6, mills: 0.6, flood: 0.6 },
  shell: { flood: 1.7, smash: 1.8, dagger: 1.5, levels: 1.4, verts: 0.7 },
  load: { mills: 1.8, dagger: 1.5, verts: 1.4, drive: 1.3, spacing: 0.7 },
}
const TO_FIELD = new Set(['flood', 'sideline', 'smash', 'stick', 'spacing'])
const MID = 53.33 / 2
export function pickConcept(s, { ballX = MID, seed = 1 } = {}) {
  const r = rngOf(seed)
  const menu = menuOf(s).map(([k, w]) => [k, w * (LOOK_W[s.look]?.[k] ?? 1)])
  let u = r() * menu.reduce((a, [, w]) => a + w, 0), key = menu[0][0]
  for (const [k, w] of menu) { u -= w; if (u <= 0) { key = k; break } }
  const c = CONCEPTS[key]
  // team 0's strong side is the screen's right: a ball on the left hash has the field to the right
  const field = ballX < MID - 1 ? 'strong' : ballX > MID + 1 ? 'weak' : (r() < 0.5 ? 'strong' : 'weak')
  const other = x => (x === 'strong' ? 'weak' : 'strong')
  const play = TO_FIELD.has(key) ? (r() < 0.8 ? field : other(field)) : (r() < 0.5 ? 'strong' : 'weak')
  const trips = !!c.trips && r() < 0.45
  return { key, name: c.name, play, trips }
}
export const conceptMenu = s => menuOf(s).map(([k]) => CONCEPTS[k].name)
// the men with the concept's routes and sides (team 0's five: outside strong, outside weak, inside strong, inside
// weak, the back)
export function withConcept(men, s, opt = {}) {
  const pk = pickConcept(s, opt)
  const c = CONCEPTS[pk.key]
  const other = pk.play === 'strong' ? 'weak' : 'strong'
  const fit = (p, want) => want.find(r => TREE[p.pos].includes(r)) ?? TREE[p.pos][0]
  return men.map((p0, i) => {
    const p = { ...p0, side: BASE_SIDE[Math.min(i, 3)], concept: pk.name, conceptKey: pk.key }
    if (p0.id === 'rb') { p.side = c.back.to === 'play' ? pk.play : other; return { ...p, route: fit(p, c.back.r) } }
    const outside = i < 2
    const onPlay = p.side === pk.play
    // trips: the away side's inside man comes over as the third man to the play side
    if (pk.trips && !outside && !onPlay) { p.side = pk.play; p.third = true; return { ...p, route: fit(p, c.trips) } }
    const want = (onPlay ? c.play : c.away)[outside ? 0 : 1]
    return { ...p, third: false, route: fit(p, want) }
  })
}
export const conceptName = men => men?.[0]?.concept ?? 'Pass game'
export const nextRoute = p => { const t = TREE[p.pos]; return t[(t.indexOf(p.route) + 1) % t.length] }

// the throw to this man on this route, with play-action or a bootleg
export function throwOf(p, { pa = false, roll = false } = {}) {
  const R = ROUTES[p.route] ?? ROUTES.hitch
  const loc = R.at === 'middle' ? 'middle' : p.side === 'strong' ? 'right' : 'left'
  return { cls: R.cls, loc, pa, roll, name: p.route }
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
  const good = men.filter(p => want.includes((ROUTES[p.route] ?? ROUTES.hitch).cls))
  if (good.length && r() < q.read) return good[Math.floor(r() * good.length)]
  return men[Math.floor(r() * men.length)]
}
