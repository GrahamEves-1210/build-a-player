// ERA CLUBS: (1) every era club's name through the clean build's term map (lib/appTerms.js): the place it becomes must
// be the club's city THEN (the Baltimore Colts are Baltimore, the San Francisco Warriors San Francisco), and what the
// engine prints for a club in that build must be its full name; (2) the first season's clubs: rating, status and the
// wins asked of a rookie, which must follow the club's real record (expansion clubs low, the champions high).
//   node scripts/eras/era-clubs-check.mjs
import { createServer } from 'vite'
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key: () => null, length: 0 }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const C = await server.ssrLoadModule('/src/lib/career.js')
const E = await server.ssrLoadModule('/src/lib/era.js')
const { seeded } = await server.ssrLoadModule('/src/lib/rng.js')
let bad = 0
const fail = (...a) => { bad++; if (bad < 60) console.log('  FAIL', ...a) }
let T = null
try { T = await server.ssrLoadModule('/src/lib/appTerms.js') } catch (e) { console.log('appTerms.js did not load here:', e.message) }
const buildFor = (S, pos, r) => { const pool = S.pool[pos].filter(p => p.attrs), b = {}; for (const t of S.types[pos]) { const p = pool[Math.floor(r() * pool.length)]; b[t] = { type: t, val: 8, qb: p.short || p.name, qbFull: p.name, team: p.team, number: p.number, subpos: p.subpos ?? null, pos: p.pos } } return b }
for (const sport of ['nfl', 'bucket']) for (const era of ['60s', '90s']) {
  const D = await C.ensureEra(sport, era)
  if (!D) { console.log(sport, era, 'no file'); continue }
  // (1) names through the term map
  if (T?.appSafe) {
    const word = sport === 'nfl' ? 'football' : 'basketball', seen = new Set()
    let n = 0
    for (const y of Object.keys(D.teams)) for (const t of D.teams[y]) {
      // (a second club of a city: the era's own name, with a word joiner after the city, reads by its own place:
      // lib/era.js SAME_CITY, "New York (Green)", "LA")
      const own = (globalThis.__eraClubs?.[sport === 'nfl' ? 'nfl' : 'nba'] ?? []).find(x => x[2] && `${x[0].replace('\u2060', '')} ${x[1]}` === `${t.city} ${t.name}`)
      const full = own ? `${own[0]} ${own[1]}` : `${t.city} ${t.name}`; if (seen.has(full)) continue; seen.add(full); n++
      const place = own?.[2] ?? t.city
      const out = T.appSafe(`Drafted by the ${full}.`, word)
      if (!out.includes(place) || out.includes(t.name)) fail(sport, era, 'term map:', full, '->', out)
      const line = T.appSafe(`${full} · the ${era}`, word)
      if (!line.startsWith(place)) fail(sport, era, 'term map (card line):', full, '->', line)
    }
    console.log(`${sport} ${era}: ${n} club names through the term map`)
  }
  // (2) the first season's clubs
  const S = E.eraTable(sport, era, D.first), pos = sport === 'nfl' ? 'qb' : 'guard'
  const rows = S.teams.map(t => {
    const c0 = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded(`clubs-${sport}`)), name: 'Cole Norwood', era })
    const roster = C.makeRoster(t.short, C.sportKey(c0)), c = { ...c0, team: t.short, roster }
    const fit = C.teamFit(t.short, pos, { roster, name: c.name, sport: C.sportKey(c), spot: sport === 'bucket' ? c.spot : null })
    const goal = C.goalsFor({ ...c, fit }).find(g => g.k === 'wins')?.n ?? null
    return { club: t.name, rec: `${t.w}-${t.l}${t.t ? `-${t.t}` : ''}`, pct: (t.w + (t.t ?? 0) / 2) / Math.max(1, t.w + t.l + (t.t ?? 0)), off: fit.off, def: fit.def, status: fit.status, goal, grades: (fit.groups ?? []).map(g => `${g.k[0]}${C.gradeOf(g.v)}`).join(' ') }
  }).sort((a, b) => b.pct - a.pct)
  console.log(`\n${sport} ${era} ${D.first}: club · real record · off / def · status · wins asked of a rookie ${pos} (of ${E.eraGames(S)}) · room grades`)
  for (const r of rows) console.log(`  ${r.club.padEnd(24)} ${r.rec.padEnd(8)} ${String(r.off).padStart(4)} /${String(r.def).padStart(4)}  ${r.status.padEnd(11)} ${String(r.goal).padStart(3)}   ${r.grades}`)
  const top = rows.slice(0, 3), low = rows.slice(-3)
  if (top.some(r => r.status === 'Rebuilding')) fail(sport, era, 'a top-three club reads Rebuilding', top.map(r => `${r.club} ${r.status}`).join(', '))
  if (low.some(r => r.status === 'Contender')) fail(sport, era, 'a bottom-three club reads Contender', low.map(r => `${r.club} ${r.status}`).join(', '))
  const asked = list => avg(list.map(r => r.goal).filter(x => x != null))   // (null: he wouldn't start there, and a backup isn't asked for wins)
  if (asked(rows.slice(-6)) >= asked(rows.slice(0, 6))) fail(sport, era, 'the worst clubs ask as many wins as the best')
}
// (3) NO MODERN CLUB BY ITS CODE. Every season of every file, every club: what the engine and the screens are handed
// for it (the team card, the logo, the figure's chips, the kicker's building, the sims' weather and opponents, the
// cards' towns, the press room) is that season's club, never today's club that happens to share the code (the 1966
// BAL Colts and today's Ravens, the HOU Oilers and the Texans, the STL Cardinals and Rams, LA, SEA, CHA, WAS).
{
  const NFL_NOW = Object.fromEntries(C.SPORT.nfl.teams.map(t => [t.short, C.SPORT.nfl.teamOf(t.short)])), NBA_NOW = Object.fromEntries(C.SPORT.bucket.teams.map(t => [t.short, C.SPORT.bucket.teamOf(t.short)]))
  for (const sport of ['nfl', 'bucket']) for (const era of ['60s', '90s']) {
    const D = E.eraData(sport, era); if (!D) continue
    const NOW = sport === 'nfl' ? NFL_NOW : NBA_NOW, pos = sport === 'nfl' ? 'k' : 'guard'
    let clubs = 0, collide = 0, real = 0, marks = 0
    const c0 = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, seeded(`leak-${sport}`)), name: 'Cole Norwood', era })
    for (let y = D.first; y <= D.last; y++) {
      const S = E.eraTable(sport, era, y), lay = E.eraSimLay(S), season = y - (sport === 'bucket' ? 1 : 0)
      const file = new Map(D.teams[y].map(t => [t.id, t]))
      for (const t of S.teams) {
        clubs++
        const f = file.get(t.short), now = NOW[t.short], full = `${f.city} ${f.name}`
        const same = !!now && now.name === full
        if (now && !same) collide++
        const c = { ...c0, season, team: t.short, phase: 'preseason' }
        const roster = C.makeRoster(t.short, C.sportKey(c)), fit = C.teamFit(t.short, pos, { roster, name: c.name, sport: C.sportKey(c) })
        // the team card: the file's name and colours
        if (fit.name.replace('\u2060', '') !== full) fail(sport, era, y, t.short, 'team card name', fit.name, '!=', full)
        if ((f.color && fit.color !== f.color) || (f.color2 && fit.color2 !== f.color2)) fail(sport, era, y, t.short, 'team card colours', fit.color, fit.color2, 'file', f.color, f.color2)
        // the logo: today's mark only where the city AND the name are still today's (by the franchise's code); a lettermark otherwise
        const logo = S.logo(t.short), frNow = f.fr ? NOW[f.fr] : null, keep = !!frNow && frNow.name === full
        if (keep) { real++; if (/^data:/.test(logo)) fail(sport, era, y, t.short, 'a club still under its name lost its mark') }
        else { marks++; if (!/^data:image\/svg/.test(logo)) fail(sport, era, y, t.short, full, 'shows a logo file:', logo.slice(0, 60)) }
        // the figure: the era's colours on every chip, and no code for the art to look a kit, a helmet or a chest word up by
        const fig = C.figureBuild({ ...c, fit, roster }, 12)
        for (const ch of Object.values(fig)) { if (ch.team != null) fail(sport, era, y, t.short, 'figure chip carries a team code', ch.team); if (ch.teamColor !== fit.color || ch.teamColor2 !== fit.color2) fail(sport, era, y, t.short, 'figure chip colours', ch.teamColor, ch.teamColor2) }
        // the press room (today's team lore): never asked
        if (C.pressFor({ ...c, fit, roster })) fail(sport, era, y, t.short, 'a press question from today\'s team lore')
        if (sport === 'nfl') {
          // the kicker's building: the era's own domes and cold cities
          const dome = lay.wx.dome.includes(t.short), home = fit.home
          if ((home === 'dome') !== dome) fail(sport, era, y, t.short, full, 'kicker home', home, 'era dome', dome)
          // the sims' opponents by name: this season's club
          const o = lay.opps[t.name] ?? lay.opps[full]; if (!o || o.short !== t.short) fail(sport, era, y, t.short, 'sim opponent table', full)
          // a dateline: a town that is right for that club that season
          const town = lay.towns?.[t.short]
          if (town && ((town === 'East Rutherford' && !((f.name === 'Giants' && y >= 1976) || (f.name === 'Jets' && y >= 1984))) || (town === 'Landover' && y < 1997) || (town === 'Foxborough' && (f.city !== 'New England' || y < 1971)) || (town === 'Orchard Park' && y < 1973) || (town === 'Baltimore' && f.city !== 'Baltimore'))) fail(sport, era, y, t.short, 'cold-game town', town)
        } else {
          if (String(E.eraClubName(S, t.short)).replace('\u2060', '') !== full) fail(sport, era, y, t.short, 'club name by code', E.eraClubName(S, t.short))
          if (/^(NOJ|KCO|KCK|SDR|SDC|NYN|WSB|BRK|CHO|NOH|NOK|CHH)$/.test(E.eraCode(S, t.short))) fail(sport, era, y, t.short, 'printed by its file id', E.eraCode(S, t.short))
        }
      }
      if (sport === 'nfl') for (const s of [...lay.wx.dome, ...lay.wx.cold]) if (!file.has(s)) fail(sport, era, y, 'weather list names a club not in the season', s)
      // the domes of the day (spot years)
      if (sport === 'nfl') { const d = lay.wx.dome.map(s => file.get(s).city).sort().join(','); const want = y < 1968 ? '' : y < 1975 ? 'Houston' : null; if (want != null && d !== want) fail(sport, era, y, 'domes', d, 'expected', want) }
    }
    console.log(`${sport} ${era}: ${clubs} club-seasons; ${collide} carry a code that is a different club today; ${real} keep today's mark (same city and name), ${marks} wear a lettermark in the file's colours`)
  }
}
function avg(a) { return a.reduce((s, x) => s + x, 0) / Math.max(1, a.length) }
console.log(`\n${bad ? `${bad} PROBLEMS` : 'ALL OK'}`)
await server.close()
process.exit(bad ? 1 : 0)
