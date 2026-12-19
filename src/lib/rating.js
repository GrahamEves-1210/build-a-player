// The online rating: how much a result moves it. Pure, shared by the game (lib/progress.js
// shows the change the moment a game ends) and the live server, which books the real
// rating (live/src/rating.js → supabase online_ratings, written by the server only).
// Fixed amounts, not opponent-weighted; never below 100; everyone starts at 800.

export const START_RATING = 800
export const MIN_RATING = 100
// Compete and the Trait Auction: by how much of the room he beat, not the bare place (owner 12-19: "+8 for 2nd out of
// 2"; 2nd was +12 in any room, so last of two gained). First is always a gain and last always a loss: first +20 in a
// two-man room (a 1v1 win, Blacktop's) up to +24 with four or more beaten... first+3 every extra man, last from -6 (competeLast),
// the places between in a straight line (five: +24 +15 +6 -3 -12). Seats filled by bots count for less (a room of real
// players counts in full). A room of one moves nothing.
// Leaving a live game: last place and a bigger hit
export const FORFEIT_RATING = -20
// last costs more the more men beat him: -6 last of two, 2 more for every extra man, -12 at most (owner 12-19: "-12 out
// of 2 is a little harsh")
export const competeLast = of => -Math.min(12, 4 + 2 * Math.max(1, of - 1))
export const competeTop = of => Math.min(24, 17 + 3 * Math.max(1, of - 1))
export const competeScale = (humans, of = humans) => (of > 1 ? 0.5 + 0.5 * Math.min(1, Math.max(0, humans - 1) / (of - 1)) : 0)
export const competeDelta = ({ place, of = null, humans = 1, forfeit = false }) => {
  const n = Math.max(1, of ?? humans)
  if (forfeit) return n > 1 ? FORFEIT_RATING : 0
  if (n < 2) return 0
  const p = Math.min(n, Math.max(1, place || n)), beat = (n - p) / (n - 1)
  const last = competeLast(n)
  return Math.round((last + (competeTop(n) - last) * beat) * competeScale(humans, n))
}
// Blacktop (1v1, 2v2, 3v3 on the live server): a win, a loss, the MVP; practice moves nothing
export const blacktopDelta = ({ won, mvp = false, forfeit = false, bots = false }) =>
  (bots ? 0 : forfeit ? FORFEIT_RATING : (won ? 20 : -12) + (mvp ? 5 : 0))
// SIXTY FEET (the online baseball duel, live/src/sixtyRoom.js): a win +20, a loss -12, a shutout win +5 more, a
// forfeit -20, a tie (the wall clock's last resort) 0. farm: the 4th or later ranked game today between the same two
// accounts moves nothing (src/lib/sixty/tune.js FARM_CAP); practice moves nothing (bots)
export const SIXTY_RATING = { win: 20, loss: -12, shutout: 5, forfeit: FORFEIT_RATING, tie: 0 }
export const sixtyDelta = ({ won, forfeit = false, shutout = false, tie = false, farm = false, bots = false }) =>
  (bots || farm || (tie && !forfeit) ? 0 : forfeit ? SIXTY_RATING.forfeit : won ? SIXTY_RATING.win + (shutout ? SIXTY_RATING.shutout : 0) : SIXTY_RATING.loss)
