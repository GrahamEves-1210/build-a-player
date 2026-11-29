// NBA FRANCHISE: a position change (as in 2K). The GM lists one of his men at another spot: a young combo guard
// behind a star point guard moves to the two, a big wing slides down to the four. He's re-rated at the new spot
// (skills.js posAdj: each spot's own read of his skills and his height), and everything keyed to a man's spot follows
// it: the rotation's five spots, the starters, the sim's shares of the boards and assists, the screens.
//
//   posMoves(F, id)         the spots he can move to: [{ spot, o (his OVR there), d (vs his natural spot), back }]
//                           (one spot over always; two when his height is right for it; never three)
//   movePos(F, id, spot)    lists him there; { ok, o, from, to } or { ok: false, why }
//
// Who and when: the GM's own men (standard and two-way, his builds too), any day of the season or the summer. A move
// back to his natural spot undoes it. His natural spot is kept as p.ns while he's listed away from it (a save from
// before has none: every man at his own spot). The league's front offices value him at his natural spot (the market's
// and trades' read, contracts.js scoreOf), so where the GM lists him never moves his price.
import { ovrOf, baseOvrOf, posAdj, natSpot, posOf, POS_SPOTS, SPOT_HT, heightOf } from './skills'

export const SPOT_NAME = { PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center' }
const ix = s => POS_SPOTS.indexOf(s)
const mineOf = (F, id) => (F.teams[F.team]?.r ?? []).find(p => p.i === id) ?? null

// can he play a spot two over: his body has to be right for it (within an inch of the spot's typical height, moving up;
// no taller than an inch over it, moving down)
const bodyFits = (p, from, to) => {
  const ht = heightOf(p), want = SPOT_HT[to]
  return ix(to) > ix(from) ? ht >= want - 1 : ht <= want + 1
}
export function posMoves(F, id) {
  const p = mineOf(F, id)
  if (!p) return []
  const nat = natSpot(p), now = posOf(p), base = baseOvrOf(p)
  const out = []
  for (const spot of POS_SPOTS) {
    if (spot === now) continue
    const steps = Math.abs(ix(spot) - ix(nat))
    const back = spot === nat
    if (!back && (steps > 2 || (steps === 2 && !bodyFits(p, nat, spot)))) continue
    const o = Math.min(99, Math.max(40, base + posAdj(p, spot)))
    out.push({ spot, o, d: o - base, back })
  }
  return out
}
export function movePos(F, id, spot) {
  const p = mineOf(F, id)
  if (!p) return { ok: false, why: 'Not on the roster' }
  const from = posOf(p)
  if (spot === from) return { ok: false, why: `Already listed at ${spot}` }
  if (!posMoves(F, id).some(m => m.spot === spot)) return { ok: false, why: `Can't play ${spot}` }
  const nat = natSpot(p)
  if (spot === nat) delete p.ns
  else p.ns = nat
  p.p = spot
  p.o = ovrOf(p)
  return { ok: true, o: p.o, from, to: spot }
}

// a man the GM moved who has left his roster (traded, waived, signed elsewhere): his new team lists him at his own
// spot again (season.js playDay, offseason.js nextStep, a save's load)
export function homePos(F) {
  const fix = p => { if (p.ns) { p.p = p.ns; delete p.ns; p.o = ovrOf(p) } }
  for (const s in F.teams) if (s !== F.team) for (const p of F.teams[s].r) fix(p)
  for (const p of F.fa ?? []) fix(p)
}
