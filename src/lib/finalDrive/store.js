// Final Drive on this device: today's Daily result, the Survivor run, the bests. And the pay, through the same
// bap:xp event the live modes use (lib/progress.js onXp: XP, and coins with PLAY_PAY and Coin Rush on top).
const KEY = 'bap_fd_v1'
const blank = () => ({ daily: null, surv: { best: 0, runs: 0, cur: null }, games: 0, wins: 0, bestScore: 0 })
export function load() { try { return { ...blank(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) } } catch { return blank() } }
export function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch {} }
export function update(fn) { const st = load(); fn(st); save(st); return st }

// the pay: a Daily's first run of the day by its score and the result; each Survivor game, more for a win
export function payDaily(score, won) {
  const xp = 15 + Math.round(score * 0.35) + (won ? 15 : 0)
  const coins = 8 + Math.round(score * 0.12) + (won ? 8 : 0)
  window.dispatchEvent(new CustomEvent('bap:xp', { detail: { xp, coins, label: `2 Minute Drill · Daily · ${score}` } }))
  return { xp, coins }
}
export function paySurvivor(won, streak) {
  const xp = won ? 20 + Math.min(20, streak * 2) : 8
  const coins = won ? 9 + Math.min(9, streak) : 3
  window.dispatchEvent(new CustomEvent('bap:xp', { detail: { xp, coins, label: won ? `2 Minute Drill · Survivor · ${streak} in a row` : '2 Minute Drill · Survivor' } }))
  return { xp, coins }
}
