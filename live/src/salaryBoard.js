// The day's Salary Cap board (GET /api/salary-board?sport=nfl|bucket|soccer|baseball&date=YYYY-MM-DD).
// The server makes it: the first ask of the day (a phone opening the board, or a play arriving)
// deals it with the shared generator (src/lib/salaryCore.js via verifyCore makeDailyBoard) and freezes
// it in that sport's grids table with the service key. From then on it's the board, whatever happens to
// the ratings, and submit.js checks every daily play against it and nothing else.
// Today and yesterday (New York) only. Anyone may ask: no sign-in, nothing written but the board.

import { makeDailyBoard, salaryBoardCheck } from '../../src/lib/verifyCore.js'
import { corsFor, json } from './submit.js'

export const SAL_TABLES = {
  nfl: { grids: 'qb_salary_cap_grids', daily: 'qb_salary_cap_plays', infinite: 'qb_salary_infinite_plays' },
  bucket: { grids: 'salary_cap_grids', daily: 'salary_cap_plays', infinite: 'salary_infinite_plays' },
  soccer: { grids: 'soccer_salary_cap_grids', daily: 'soccer_salary_cap_plays', infinite: 'soccer_salary_infinite_plays' },
  baseball: { grids: 'baseball_salary_cap_grids', daily: 'baseball_salary_cap_plays', infinite: 'baseball_salary_infinite_plays' },
}
// the daily board's position per sport (football: QB; basketball: one board for both; soccer: the striker; baseball: batters)
const BOARD_POS = { nfl: 'qb', bucket: 'guard', soccer: 'st', baseball: 'bat' }

export const nyDay = (offset = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 86400000))

const svc = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` })
async function readBoard(env, table, date) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?date_str=eq.${date}&select=grid&limit=1`, { headers: svc(env) }).catch(() => null)
  if (!r?.ok) return { ok: false }
  return { ok: true, grid: (await r.json().catch(() => null))?.[0]?.grid ?? null }
}

// The day's frozen board for a sport, frozen now if nobody has yet → the grid, or null if the
// database can't be reached. (Two at once: the insert keeps the first, and both read that one back.)
export async function ensureBoard(env, sport, date) {
  const T = SAL_TABLES[sport]
  if (!T || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  const have = await readBoard(env, T.grids, date)
  if (!have.ok) return null
  if (have.grid) return have.grid
  const grid = makeDailyBoard(sport, date, BOARD_POS[sport])
  if (!grid) return null
  await fetch(`${env.SUPABASE_URL}/rest/v1/${T.grids}?on_conflict=date_str`, {
    method: 'POST',
    headers: { ...svc(env), 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ date_str: date, grid }),
  }).catch(() => null)
  const after = await readBoard(env, T.grids, date)
  return after.ok ? after.grid : null
}

export async function handleSalaryBoard(req, env, url) {
  const cors = { ...corsFor(req), 'Access-Control-Allow-Methods': 'GET, OPTIONS' }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'GET') return json({ error: 'GET only' }, 405, cors)
  const sport = url.searchParams.get('sport'), date = url.searchParams.get('date')
  if (!SAL_TABLES[sport]) return json({ error: 'unknown sport' }, 400, cors)
  if (date !== nyDay(0) && date !== nyDay(-1)) return json({ error: 'not today\'s board' }, 422, cors)
  const grid = await ensureBoard(env, sport, date)
  if (!grid) return json({ error: 'board unavailable' }, 503, cors)
  // (a board that isn't one would turn every play away: say so rather than deal it)
  if (!salaryBoardCheck(sport, grid, BOARD_POS[sport])) return json({ error: 'bad board' }, 500, cors)
  return new Response(JSON.stringify({ date, grid }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120', ...cors } })
}
