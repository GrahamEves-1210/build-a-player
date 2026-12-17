// CAREER'S GAME GRADE (the path, 2026-12-15): 0-3 stars for one game, read off his own line in it, against what his
// position asks for and what his season says he does on a normal day. Pure: lib/career.js books each season's log
// with it, lib/careerPath.js draws the stops from it. Nothing here touches a sim, a rating or an award.
import { gameForm, bigGame, bustGame } from './seasonDirector.js'

// his normal day: the form scores of the season as it was simulated before a ball was played (active.base: the same
// schedule, his ratings that year), so a grade means the same in week 2 as in week 17
export function gameNorm(pos, games) {
  const v = (games ?? []).filter(g => g && !g.sat && g.app !== 0).map(g => gameForm(pos, g)).filter(x => x != null)
  if (v.length < 3) return null
  const m = v.reduce((s, x) => s + x, 0) / v.length
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length)
  return { m, sd: Math.max(sd, Math.abs(m) * 0.2, 1) }
}
// a game he didn't play (out hurt, not yet the starter, an unused sub): null, a hollow stop
export const didPlay = g => !!g && !g.sat && g.app !== 0
// 3: a big game (his position's big-game bar, or well above his normal day); 2: a good, solid day; 1: below his
// normal; 0: a bad one (his position's bust bar and well under his normal). No line to read: a win is a 2, a loss a 1.
export function gameStars(g, pos, norm) {
  if (!didPlay(g)) return null
  const f = gameForm(pos, g)
  if (f == null || !norm) return bigGame(pos, g) ? 3 : g.won ? 2 : 1
  const z = (f - norm.m) / norm.sd
  let s = z >= 0.8 ? 3 : z >= -0.45 ? 2 : z >= -1.15 ? 1 : 0
  if (bigGame(pos, g)) s = 3
  else if (bustGame(pos, g)) s = Math.min(s, z < -0.8 ? 0 : 1)
  return s
}
const resOf = g => (g.won ? 'W' : g.drawn ? 'D' : 'L')
// A season's games, two characters a game: the result (W, L, D) and his stars (0-3, '-' did not play). What a booked
// season keeps (season.path): 82 games are 164 characters.
export function gameLog(games, pos, baseGames = games) {
  const norm = gameNorm(pos, baseGames?.length ? baseGames : games)
  return (games ?? []).map(g => `${resOf(g)}${gameStars(g, pos, norm) ?? '-'}`).join('')
}
// back out of the string: [{ r: 'W' | 'L' | 'D', stars: 0-3 | null }]
export function readLog(s) {
  if (typeof s !== 'string' || s.length % 2) return null
  const out = []
  for (let i = 0; i < s.length; i += 2) { const st = s[i + 1]; out.push({ r: s[i], stars: st === '-' ? null : Number(st) }) }
  return out
}
