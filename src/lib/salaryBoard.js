// A day's Salary Cap board, as everyone plays it (QBSalaryCap, BucketSalaryCap, SoccerSalaryCap,
// BaseballSalaryCap). The live server makes and freezes each day's board (live/src/salaryBoard.js) and
// checks every daily play against that one only, so the screens play it too: never one this device
// deals itself from today's ratings, and never one this device writes.
import { supabase } from './supabase'
import { LIVE_HTTP } from './liveUrl'
import { TIERS } from './salaryCore'

const shapeOk = (grid, ncols) => Array.isArray(grid) && grid.length === ncols
  && grid.every(col => Array.isArray(col) && col.length === TIERS.length && col.every((c, ti) => c && typeof c.name === 'string' && Number(c.price) === TIERS[ti]))

async function fromServer(sport, dateStr, ncols) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const t = setTimeout(() => ctl?.abort(), 6000)
  try {
    const r = await fetch(`${LIVE_HTTP}/api/salary-board?sport=${sport}&date=${dateStr}`, { signal: ctl?.signal })
    if (!r.ok) return null
    const j = await r.json()
    return shapeOk(j?.grid, ncols) ? j.grid : null
  } catch { return null } finally { clearTimeout(t) }
}
async function fromTable(table, dateStr, ncols) {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.from(table).select('grid').eq('date_str', dateStr).maybeSingle()
    return !error && shapeOk(data?.grid, ncols) ? data.grid : null
  } catch { return null }
}

// The day's frozen board → the grid, or null when it can't be had (the screen then deals its own as a
// practice board that doesn't post). The stored copy is read alongside the server's ask, so a frozen
// day opens on whichever answers first; an unfrozen day waits for the server to make it.
export function loadDailyBoard({ sport, table, dateStr, ncols }) {
  return new Promise(resolve => {
    let left = 2, done = false
    const take = g => {
      if (done) return
      if (g) { done = true; resolve(g); return }
      if (--left === 0) { done = true; resolve(null) }
    }
    fromTable(table, dateStr, ncols).then(take)
    fromServer(sport, dateStr, ncols).then(take)
    // (neither answering in a few seconds: the practice board, with Retry)
    setTimeout(() => { if (!done) { done = true; resolve(null) } }, 4500)
  })
}

// A frozen card as the screen draws it: the player's look from today's data (photo, colors), the
// board's own name, team, price and ratings. fullAttrs: the whole card as frozen, or, on an older board
// that kept only the column's traits, those over today's ratings (lib/verifyCore.js frozenAttrs, the same)
export function hydrateCell(cell, real, look = {}) {
  const fullAttrs = cell.fullAttrs && typeof cell.fullAttrs === 'object' ? cell.fullAttrs : { ...(real?.attrs ?? {}), ...(cell.attrs ?? {}) }
  return { ...(real ?? {}), ...cell, ...look, fullAttrs }
}

// The board with a saved shuffle on it: a column's five reordered ({ col: { ci: players } }) or a
// tier's five moved across columns ({ row: { ti: { ci: card } } })
export function withShuffle(grid, col = {}, row = {}) {
  return grid.map((c, ci) => (col[ci] ?? c).map((p, ti) => row[ti]?.[ci] ?? p))
}
// A saved shuffle made on the same board → the same shuffle on the frozen cards; one made on
// another board (a practice board, or one from before the board was settled) → null
export function shuffleOnBoard(grid, saved) {
  const names = a => a.map(p => p?.name).sort().join('|')
  const byName = new Map(grid.flat().map(c => [c.name, c]))
  const col = {}, row = {}
  for (const [ci, players] of Object.entries(saved?.col ?? {})) {
    if (!Array.isArray(players) || names(players) !== names(grid[ci] ?? [])) return null
    col[ci] = players.map((p, ti) => ({ ...byName.get(p.name), price: TIERS[ti], id: p.id }))
  }
  for (const [ti, map] of Object.entries(saved?.row ?? {})) {
    const moved = Object.values(map ?? {})
    if (names(moved) !== names(grid.map(c => c[ti]))) return null
    row[ti] = Object.fromEntries(Object.entries(map).map(([ci, p]) => {
      const cell = byName.get(p.name)
      const attrs = Object.fromEntries(Object.keys(p.attrs ?? {}).map(k => [k, cell.fullAttrs?.[k] ?? p.attrs[k]]))
      return [ci, { ...cell, price: p.price, attrs, id: p.id }]
    }))
  }
  return { col, row }
}
// The picks that are on the board (same column, same price, same player), as its own cards
export function picksOnBoard(sel, board) {
  const out = {}
  for (const [ci, p] of Object.entries(sel ?? {})) {
    const c = board?.[ci]?.find(x => x.name === p?.name && Number(x.price) === Number(p?.price))
    if (c) out[ci] = c
  }
  return out
}
