// Every player the app pictures is a jersey: his team and his number (owner 11-29: "how does Bill Russell not have a
// jersey? Every player should have one"). Walks every NFL, NBA, College Football and College Basketball roster and
// legends file in src/data (the way scripts/build-jersey-index.mjs reads them) and, for each man:
//   - with a photo: the jersey index knows the photo (his team's jersey, his number)
//   - with none: the app's no-photo jersey (lib/noPhoto.js → lib/appArt.js x/ keys) resolves to a team with colours
//     and a number, both from his record and from his name alone (the screens that have only his name)
// Lists any that don't and fails. Run from the repo root:  node scripts/check-app-jerseys.mjs
import { createServer } from 'vite'
import { readdirSync } from 'fs'

globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() } }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const load = f => server.ssrLoadModule('/src/data/' + f)
const { xRow } = await server.ssrLoadModule('/src/lib/appArt.js')
const { noPhotoKey } = await server.ssrLoadModule('/src/lib/noPhoto.js')
const INDEX = (await load('jersey-index.json')).default
const NFL_HS = (await load('headshots.json')).default
const NBA_HS = (await load('nba-headshots.json')).default

const strip = s => String(s).replace(/^\/?headshots\//, '').replace(/\.(webp|png|jpe?g)$/i, '')
const leagueOf = f => (/^nba-/.test(f) ? 'nba' : /^cfb-/.test(f) ? 'cfb' : /^cbb-/.test(f) ? 'cbb' : /^(mlb|soccer|legacy-resumes-(baseball|soccer))/.test(f) ? null : 'nfl')
// (not players: the coaches are their team's mark, the creators are the game's)
const SKIP = /^(nfl-coaches|nba-coaches|creators|profile-icons|.*-teams|.*-conferences|.*-attrs|player-ages|nba-injuries|team-lore-.*|ratings-patch)$/
const keyOf = (p, lg) => p.headshot ? strip(p.headshot) : lg === 'nfl' && NFL_HS[p.name] ? strip(NFL_HS[p.name]) : lg === 'nba' && NBA_HS[p.name] ? 'nba/' + strip(NBA_HS[p.name]) : null

const seen = new Set(), bad = [], per = {}
let photo = 0, nophoto = 0
function check(p, f, lg) {
  const tag = `${f}: ${p.name} (${p.team}${p.number != null ? ' #' + p.number : ''})`
  const c = (per[f] ??= { n: 0, nophoto: 0 }); c.n++
  const k = keyOf(p, lg)
  if (k) {
    photo++
    if (!INDEX.p[k]) bad.push(`${tag}: photo ${k} not in the jersey index (a plain grey jersey)`)
    return
  }
  nophoto++; c.nophoto++
  // his record (the screens that hold it), then his name alone (the screens that have only that)
  for (const [how, key] of [['record', noPhotoKey(p, lg)], ['name', `x/${lg}/@/${p.name}`]]) {
    const x = xRow(key, how === 'name' ? String(p.team).replace(/^c[fb]b\//, '') : null)
    if (!x) { bad.push(`${tag}: ${how} key ${key} unreadable`); continue }
    if (!x.colors) bad.push(`${tag}: ${how}: no colours for ${x.league} ${x.team || '(no team)'}`)
    if (!/^\d{1,2}$/.test(String(x.number))) bad.push(`${tag}: ${how}: no number`)
    if (p.number != null && /^\d{1,2}$/.test(String(p.number)) && String(x.number) !== String(p.number)) bad.push(`${tag}: ${how}: wears ${x.number}, not his ${p.number}`)
  }
}
function walk(x, f, lg, depth = 0) {
  if (!x || typeof x !== 'object' || depth > 3 || seen.has(x)) return
  seen.add(x)
  if (Array.isArray(x)) { for (const r of x) { if (r && typeof r === 'object' && typeof r.name === 'string' && typeof r.team === 'string' && r.team) check(r, f, lg); else walk(r, f, lg, depth + 1) } return }
  for (const v of Object.values(x)) walk(v, f, lg, depth + 1)
}
const files = readdirSync('src/data').filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).filter(f => !SKIP.test(f) && leagueOf(f)).sort()
for (const f of files) {
  let m
  try { m = await load(f + '.js') } catch (e) { console.warn('skip', f, e.message.split('\n')[0]); continue }
  for (const v of Object.values(m)) walk(v, f, leagueOf(f))
}
await server.close()
for (const [f, c] of Object.entries(per)) console.log(`${f.padEnd(22)} ${String(c.n).padStart(5)} players, ${String(c.nophoto).padStart(4)} with no photo`)
console.log(`\n${photo + nophoto} players: ${photo} with a photo, ${nophoto} with none; ${bad.length} problems`)
for (const b of bad.slice(0, 200)) console.log('  ' + b)
process.exit(bad.length ? 1 : 0)
