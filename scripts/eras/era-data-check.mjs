// An era file against its schema (src/data/eras/*.json, read by lib/era.js), with messages a person can act on.
//   node scripts/eras/era-data-check.mjs [file ...]        (no file: every file in src/data/eras)
// Errors: what lib/era.js cannot run on. Warnings: what it runs on but a career would notice (a short room, a club
// with no draft picks, a man listed twice).
import fs from 'node:fs'
import path from 'node:path'

const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync('src/data/eras').filter(f => f.endsWith('.json')).map(f => path.join('src/data/eras', f))
const NFL_GROUPS = ['qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k'], NFL_NEED = { qb: 1, rb: 1, wr: 3, te: 1, ol: 5, dl: 4, lb: 3, db: 4, k: 1 }
const NFL_ENV = ['ppg', 'passYpg', 'rushYpg', 'cmpPct', 'passAttPg', 'rushAttPg', 'intPct', 'sackPg', 'fgPct', 'ypc'], NBA_ENV = ['ppg', 'pace', 'fgPct', 'ftPct', 'tpa', 'tpPct', 'rpg', 'apg']
let failed = 0
for (const file of files) {
  const errs = [], warns = []
  const err = m => { if (errs.length < 40) errs.push(m) }, warn = m => { if (warns.length < 25) warns.push(m) }
  let D
  try { D = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { console.log(`${file}: not JSON (${e.message})`); failed++; continue }
  const nfl = D.sport === 'nfl'
  if (!['nfl', 'nba'].includes(D.sport)) err(`sport is ${JSON.stringify(D.sport)}: "nfl" or "nba"`)
  if (!['60s', '90s'].includes(D.era)) err(`era is ${JSON.stringify(D.era)}: "60s" or "90s"`)
  if (!Number.isInteger(D.first) || !Number.isInteger(D.last) || D.last < D.first) err(`first / last: ${D.first} / ${D.last}`)
  for (const k of ['attrs', 'teams', 'format', 'env', 'players', 'seasons', 'draft']) if (!D[k]) err(`"${k}" is missing`)
  if (errs.length) { console.log(`\n${file}\n  ${errs.join('\n  ')}`); failed++; continue }
  const groups = nfl ? NFL_GROUPS : ['guard', 'big']
  for (const g of groups) if (!Array.isArray(D.attrs[g]) || !D.attrs[g].length) err(`attrs.${g} is missing`)
  const off = nfl ? 7 : 6, P = D.players
  P.forEach((p, i) => { if (!p?.n) err(`players[${i}] has no name (n)`); if (!(p.ht > 50 && p.ht < 100)) warn(`players[${i}] ${p.n}: height ${p.ht}`); if (!Number.isInteger(p.by)) warn(`players[${i}] ${p.n}: birth year ${p.by}`) })
  const dup = new Map(); P.forEach(p => dup.set(p.n, (dup.get(p.n) ?? 0) + 1))
  const twins = [...dup].filter(([, n]) => n > 1)
  if (twins.length) warn(`${twins.length} names belong to two men (the lesser one is shown with his birth year): ${twins.slice(0, 6).map(([n]) => n).join(', ')}`)
  let prevIds = null
  for (let y = D.first; y <= D.last; y++) {
    const T = D.teams[y], F = D.format[y], V = D.env[y], rows = D.seasons[y]
    if (!Array.isArray(T) || !T.length) { err(`${y}: no teams`); continue }
    if (!F) err(`${y}: no format`); if (!V) err(`${y}: no env`); if (!Array.isArray(rows)) { err(`${y}: no seasons rows`); continue }
    const ids = new Set(T.map(t => t.id))
    if (ids.size !== T.length) err(`${y}: a club id twice`)
    for (const t of T) {
      for (const k of ['id', 'city', 'name', 'conf', 'div']) if (!t[k] && t[k] !== '') err(`${y} ${t.id}: no ${k}`)
      if (!Number.isFinite(t.w) || !Number.isFinite(t.l)) err(`${y} ${t.id}: no record (w / l)`)
      if (!/^#[0-9a-f]{6}$/i.test(t.color ?? '')) warn(`${y} ${t.id}: color ${t.color}`)
    }
    if (F) {
      if (!Number.isInteger(F.games) || F.games < 8) err(`${y}: format.games ${F.games}`)
      if (!Array.isArray(F.rounds) || !F.rounds.length) err(`${y}: format.rounds`)
      if (nfl ? !Number.isInteger(F.seeds) : !Number.isInteger(F.playoffTeams)) err(`${y}: format.${nfl ? 'seeds' : 'playoffTeams'}`)
      if (!nfl && typeof F.threePoint !== 'boolean') err(`${y}: format.threePoint`)
      const g = T.map(t => t.w + t.l + (t.t ?? 0)); if (F.games && Math.max(...g) > F.games + 1) warn(`${y}: a club played ${Math.max(...g)} games, the format says ${F.games}`)
    }
    if (V) for (const k of nfl ? NFL_ENV : NBA_ENV) if (!Number.isFinite(V[k])) err(`${y}: env.${k} is ${V[k]}`)
    // (a club that vanished without a successor is fine: lib/era.js follows its men; this only lists it)
    if (prevIds) { const gone = [...prevIds].filter(id => !ids.has(id) && !T.some(t => t.fr && t.fr === (D.teams[y - 1].find(x => x.id === id)?.fr ?? '-'))); if (gone.length) warn(`${y}: no club carries on from ${gone.join(', ')}`) }
    prevIds = ids
    const room = new Map(), seen = new Set()
    for (const [k, r] of rows.entries()) {
      if (!Array.isArray(r) || r.length < off + 3) { err(`${y} row ${k}: too short`); continue }
      const [i, tid, pos] = r
      if (!P[i]) { err(`${y} row ${k}: player index ${i}`); continue }
      if (!ids.has(tid)) err(`${y} ${P[i].n}: club ${tid} is not in teams[${y}]`)
      const g = nfl ? String(pos).toLowerCase() : /^(PF|C)$/.test(pos) ? 'big' : /^(PG|SG|SF)$/.test(pos) ? 'guard' : null
      if (!g || !D.attrs[g]) { err(`${y} ${P[i].n}: position ${pos}`); continue }
      if (r.length !== off + D.attrs[g].length) err(`${y} ${P[i].n}: ${r.length - off} ratings, ${g} has ${D.attrs[g].length}`)
      if (r.slice(off).some(v => !(v >= 0 && v <= 11))) err(`${y} ${P[i].n}: a rating outside 0-11`)
      const age = nfl ? r[6] : r[5]; if (!(age >= 17 && age <= 50)) warn(`${y} ${P[i].n}: age ${age}`)
      if (nfl && g === 'ol' && !['LT', 'LG', 'C', 'RG', 'RT'].includes(String(r[3]).toUpperCase())) warn(`${y} ${P[i].n}: a lineman with no spot (${r[3]})`)
      if (seen.has(i)) warn(`${y} ${P[i].n}: listed twice`); seen.add(i)
      room.set(`${tid}|${g}`, (room.get(`${tid}|${g}`) ?? 0) + 1)
    }
    for (const t of T) for (const g of groups) { const n = room.get(`${t.id}|${g}`) ?? 0, need = nfl ? NFL_NEED[g] : g === 'guard' ? 3 : 2; if (n < need) (n === 0 ? err : warn)(`${y} ${t.id}: ${n} ${g} (a lineup needs ${need})`) }
    const dr = D.draft[y]
    if (!Array.isArray(dr) || !dr.length) (y === D.first ? err : warn)(`${y}: no draft`)
    else for (const [k, r] of dr.entries()) { if (!Number.isInteger(r[0]) || !Number.isInteger(r[1])) err(`${y} draft row ${k}: pick / round`); if (r[3] >= 0 ? !P[r[3]] : !r[4]) err(`${y} draft row ${k}: no player`); if (k < 3 && !ids.has(r[2])) warn(`${y} draft: ${r[2]} is not a club that season`) }
  }
  console.log(`\n${file}: ${D.sport} ${D.era} ${D.first}-${D.last}, ${P.length} players${D.fixture ? ' (a fixture)' : ''}`)
  if (errs.length) { failed++; console.log(`  ${errs.length} ERRORS\n  ${errs.join('\n  ')}`) }
  if (warns.length) console.log(`  ${warns.length} warnings\n  ${warns.join('\n  ')}`)
  if (!errs.length) console.log('  schema ok')
}
process.exit(failed ? 1 : 0)
