// His line has to fit on the scoreboard (player report 2026-11-29: "53 points ... and we lost 64-48").
// Basketball: the most a man has scored of his team's points is in the 55-65% range (Kobe's 81 of 122 is 66%,
// Wilt's 100 of 169 is 59%); a normal big night is 30-45%. And what he creates (his points plus the baskets he
// set up, about 2.3 points an assist) tops out near 72% even on a record night: the other four score too.
//   fitShare({ pts, ast, usual, my, opp, canWin }) → { team, pts, ast }
//   · a huge night lifts his team's score with him (he's the reason they scored): half of what he scored over his
//     usual night, up to 12 points, and only as far as the score needs. canWin false: the result stands (a loss
//     stays a loss by at least a point); lift false: the score is fixed (a scripted one), only his line fits
//   · whatever still doesn't fit comes off his line: points first (to his share of the final), then assists (his
//     points not below his usual night, so a big passing night doesn't take a normal scoring night away)
export const SHARE = { pts: 0.6, made: 0.72, ast: 2.3, lift: 0.5, liftMax: 12 }

export function fitShare({ pts, ast = 0, usual = 0, my, opp, canWin = true, lift: liftOk = true }) {
  const need = Math.max(pts / SHARE.pts, (pts + SHARE.ast * ast) / SHARE.made)
  let lift = 0
  if (need > my && liftOk) {
    lift = Math.max(0, Math.min(Math.ceil(need - my), Math.round(Math.max(0, pts - usual) * SHARE.lift), SHARE.liftMax))
    if (!canWin && my < opp) lift = Math.min(lift, Math.max(0, opp - 1 - my))
    if (my + lift === opp) lift = Math.max(0, lift - 1)   // (no tie at the horn: the game had its ending)
  }
  const team = my + lift
  let P = Math.min(pts, Math.floor(team * SHARE.pts)), A = ast
  if (P + SHARE.ast * A > team * SHARE.made) {
    P = Math.max(Math.min(P, Math.round(usual)), Math.floor(team * SHARE.made - SHARE.ast * A))
    A = Math.max(0, Math.min(A, Math.floor((team * SHARE.made - P) / SHARE.ast)))
  }
  return { team, pts: Math.max(0, P), ast: A }
}
// does a line fit a final of `team` points
export const fitsShare = (pts, ast, team) => pts <= team * SHARE.pts && pts + SHARE.ast * (ast ?? 0) <= team * SHARE.made
