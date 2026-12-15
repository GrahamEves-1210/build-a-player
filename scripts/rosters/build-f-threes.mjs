// THE "ALL F THREE POINTERS" COMMUNITY ROSTER: the game's own NBA league as it is today (the same 30 teams, the same
// men on them, their ages and numbers, every rating as the game has it), with one change: every man's three-point
// shooting (jumpShot, the jumper: the only shooting rating the game has) is an F, the bottom of the grade ladder.
// Writes the roster file and supabase/seed_f_threes_roster.sql, which the owner runs after community_rosters.sql.
//   node scripts/rosters/build-f-threes.mjs            (from the repo root)
// The file is checked with the game's own validateRoster before anything is written.
import { createServer } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const NAME = 'All F three pointers', OWNER = 'Creator'
const OUT_JSON = path.join(ROOT, 'scripts/rosters/all-f-three-pointers.bap-roster.json')
const OUT_SQL = path.join(ROOT, 'supabase/seed_f_threes_roster.sql')

const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const R = await server.ssrLoadModule('/src/lib/customRosters.js')
const { NBA_GUARD_PLAYERS, GUARD_TYPES } = await server.ssrLoadModule('/src/data/nba-guards.js')
const { NBA_BIG_PLAYERS, BIG_TYPES } = await server.ssrLoadModule('/src/data/nba-bigs.js')
const { NBA_TEAMS } = await server.ssrLoadModule('/src/data/nba-teams.js')
const { BIRTH_NBA } = await server.ssrLoadModule('/src/data/player-ages.js')
await server.close()

const F = R.GRADES.indexOf('F')   // 0: the bottom of the ladder
const THREE = 'jumpShot'
if (F !== 0 || !GUARD_TYPES.includes(THREE) || !BIG_TYPES.includes(THREE)) throw new Error('the grade ladder or the shooting rating has changed: check this script')

const EAST = new Set(['ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS'])
const year = new Date().getFullYear()
const teams = NBA_TEAMS.map(T => {
  const nick = /Trail Blazers$/.test(T.name) ? 'Trail Blazers' : T.name.split(' ').pop(), city = T.name.slice(0, -nick.length).trim()
  return { id: T.short, city, name: nick, conf: EAST.has(T.short) ? 'East' : 'West', color: T.color.toLowerCase(), color2: T.color2.toLowerCase() }
})
// every man once, in the group the game plays him in (the guard pool's few PFs stay guards as SFs, the big pool's SFs
// stay bigs as PFs), his ratings as they are, the jumper an F
const seen = new Set(), players = []
const man = (p, group) => {
  if (!p.attrs || seen.has(p.name)) return
  seen.add(p.name)
  const types = group === 'guard' ? GUARD_TYPES : BIG_TYPES
  const pos = group === 'guard' ? (['PG', 'SG', 'SF'].includes(p.position) ? p.position : 'SF') : (['PF', 'C'].includes(p.position) ? p.position : 'PF')
  const attrs = Object.fromEntries(types.map(k => [k, k === THREE ? F : Math.max(0, Math.min(11, Math.round(p.attrs[k] ?? 3)))]))
  const age = BIRTH_NBA[p.name] ? Math.max(18, Math.min(45, year - BIRTH_NBA[p.name])) : null
  const out = { name: p.name, team: p.team, pos }
  if (age != null) out.age = age
  if (Number.isInteger(Number(p.number)) && Number(p.number) >= 0 && Number(p.number) <= 99 && p.number !== '' && p.number != null) out.number = Number(p.number)
  out.attrs = attrs
  players.push(out)
}
// (a man in both pools goes where his listed position puts him)
for (const p of NBA_GUARD_PLAYERS) if (!['PF', 'C'].includes(p.position) || !NBA_BIG_PLAYERS.some(q => q.name === p.name)) man(p, 'guard')
for (const p of NBA_BIG_PLAYERS) man(p, 'big')
for (const p of NBA_GUARD_PLAYERS) man(p, 'guard')
// A room the game's own league leaves short (it fills those with made-up veterans when a career makes its rosters) is
// filled the way the roster template fills one (named by the city: "76ers" has digits): a reserve rated a C across the board, his jumper an F like everyone's
const RES = { guard: ['Guard', 'SG', 5, ['PG', 'SG', 'SF']], big: ['Big', 'PF', 4, ['PF', 'C']] }
const ROMAN = ['', ' II', ' III', ' IV']
let reserves = 0
for (const t of teams) for (const [group, [word, pos, need, ok]] of Object.entries(RES)) {
  const have = players.filter(p => p.team === t.id && ok.includes(p.pos)).length
  const types = group === 'guard' ? GUARD_TYPES : BIG_TYPES
  for (let i = 0; i < need - have; i++) { players.push({ name: `${t.city} Reserve ${word}${ROMAN[i]}`, team: t.id, pos: group === 'big' && i % 2 ? 'C' : pos, attrs: Object.fromEntries(types.map(k => [k, k === THREE ? F : 3])) }); reserves++ }
}

// (compact: no spaces, no height or weight; the validator reads a missing one as not given)
const file = { format: R.ROSTER_FORMAT, v: R.ROSTER_V, sport: 'nba', name: NAME, author: OWNER, teams, players }
const v = R.validateRoster(file)
if (!v.ok) { console.error('The roster does not pass validateRoster:\n  ' + v.errors.slice(0, 20).join('\n  ')); process.exit(1) }
if (v.warnings.length) console.log('warnings:', v.warnings.join(' | '))
if (!v.roster.players.every(p => p.attrs[THREE] === F)) throw new Error('a jumper came out other than F')
const text = JSON.stringify(file)
mkdirSync(path.dirname(OUT_JSON), { recursive: true })
writeFileSync(OUT_JSON, text + '\n')

// ── the SQL: one block, run after community_rosters.sql ──
// (the JSON goes in a dollar-quoted string: no quote in it can end the literal)
if (text.includes('$roster$')) throw new Error('the roster text has the quote tag in it')
const sql = `-- ════════════════════════════════════════════════════════════════════════════
-- Community rosters: the first one, "${NAME}" (basketball)
-- ════════════════════════════════════════════════════════════════════════════
-- Run AFTER community_rosters.sql. Made by scripts/rosters/build-f-threes.mjs (run it again to rebuild this file):
-- today's NBA league as the game has it, ${v.roster.teams.length} teams and ${v.roster.players.length} players, with every man's jump shot (the
-- three-point rating) an F. (${reserves} of them are reserves rated a C, where the game's own league is short a man at a spot.) Listed under the account named "${OWNER}" with 1 download.
--
-- Make the account first: sign in to the game once with the username ${OWNER}. If there is no such account the block
-- stops with an error and nothing is written.
-- Safe to run twice: if ${OWNER} already has a basketball roster of this name, it does nothing.
-- (The guard trigger sets the owner to whoever runs the insert and the downloads to 0, so it is switched off for this
-- one insert and on again before the block ends. Everything runs as one transaction: an error leaves it on.)
-- The roster: ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB of JSON.

do $$
declare
  acct uuid;
  uname text;
  doc jsonb := $roster$${text}$roster$::jsonb;
begin
  select id, username into acct, uname from public.accounts where lower(btrim(username)) = lower('${OWNER}') limit 1;
  if acct is null then
    raise exception 'No account is named ${OWNER}. Sign in to the game once with the username ${OWNER}, then run this again.';
  end if;
  if not exists (select 1 from auth.users where id = acct) then
    raise exception 'The ${OWNER} account has no sign-in (auth.users). Sign in to the game once as ${OWNER}, then run this again.';
  end if;
  if exists (select 1 from public.community_rosters where owner = acct and sport = 'nba' and lower(name) = lower('${NAME}')) then
    raise notice '${OWNER} already has "${NAME}". Nothing to do.';
    return;
  end if;

  alter table public.community_rosters disable trigger community_rosters_guard;
  insert into public.community_rosters (sport, name, owner, owner_name, created_at, updated_at, downloads, teams, players, size, roster)
  values ('nba', '${NAME}', acct, btrim(uname), now(), now(), 1,
          jsonb_array_length(doc -> 'teams'), jsonb_array_length(doc -> 'players'), octet_length(doc::text), doc);
  alter table public.community_rosters enable trigger community_rosters_guard;
  raise notice 'Added "${NAME}" for %: % teams, % players.', btrim(uname), jsonb_array_length(doc -> 'teams'), jsonb_array_length(doc -> 'players');
end;
$$;
`
writeFileSync(OUT_SQL, sql)
console.log(`${v.roster.teams.length} teams, ${v.roster.players.length} players (${reserves} reserves where a room was short), every ${THREE} ${R.GRADES[F]}`)
console.log(`${path.relative(ROOT, OUT_JSON)}: ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`)
console.log(`${path.relative(ROOT, OUT_SQL)}: ${(Buffer.byteLength(sql) / 1024).toFixed(1)} KB`)
