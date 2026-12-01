// Final Drive on this device: today's Daily result and the bests. And the pay, through the same
// bap:xp event the live modes use (lib/progress.js onXp: XP, and coins with PLAY_PAY and Coin Rush on top).
const KEY = 'bap_fd_v1'
const blank = () => ({ daily: null, games: 0, wins: 0, bestScore: 0 })
export function load() { try { return { ...blank(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) } } catch { return blank() } }
export function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch {} }
export function update(fn) { const st = load(); fn(st); save(st); return st }

// the pay: the day's first run, by its score and the result (a replay pays nothing)
export function payDaily(score, won) {
  const xp = 15 + Math.round(score * 0.35) + (won ? 15 : 0)
  const coins = 8 + Math.round(score * 0.12) + (won ? 8 : 0)
  window.dispatchEvent(new CustomEvent('bap:xp', { detail: { xp, coins, label: `2 Minute Drill · Daily · ${score}` } }))
  return { xp, coins }
}
