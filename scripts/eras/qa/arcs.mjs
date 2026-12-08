// QA: every tracked legend's overall season by season on the engine's scale, beside his real line, and the arcs that
// don't read like his career: a legend at his best as a raw rookie, a peak years from his real best seasons, a star
// still elite years after his production fell away, a near-full rating in a season he barely played.
//   node scripts/eras/qa/arcs.mjs [sport] [era] [--names "A;B"] [--all] [--out <file>]
// Prints the tracked men in full and a FLAGS list (every man with a peak of 88+ is screened, not only the tracked ones).
import { boot } from './drive.mjs'
import fs from 'node:fs'
const args = process.argv.slice(2)
const flag = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null }
const pos = args.filter((a, k) => !a.startsWith('--') && !(k > 0 && ['--names', '--out'].includes(args[k - 1])))
const ONLY = { sport: pos[0] ?? null, era: pos[1] ?? null }
const OUT = flag('--out')
const TRACK = {
  'bucket@60s': ['Wilt Chamberlain', 'Bill Russell', 'Oscar Robertson', 'Jerry West', 'Elgin Baylor', 'Kareem Abdul-Jabbar', 'Rick Barry', 'Julius Erving', 'Larry Bird', 'Magic Johnson', 'Bill Walton', 'Bernard King', 'Michael Jordan', 'Moses Malone', 'Pete Maravich', 'Willis Reed', 'Tiny Archibald', 'George Gervin', 'Isiah Thomas', 'Hakeem Olajuwon', 'Connie Hawkins', 'Spencer Haywood', 'Bob McAdoo', 'David Thompson', 'Dave Cowens', 'Walt Frazier'],
  'bucket@90s': ['Michael Jordan', 'Magic Johnson', 'Hakeem Olajuwon', "Shaquille O'Neal", 'Kobe Bryant', 'Tim Duncan', 'Kevin Garnett', 'Allen Iverson', 'LeBron James', 'Dirk Nowitzki', 'Steve Nash', 'Grant Hill', 'Penny Hardaway', 'Yao Ming', 'Derrick Rose', 'Tracy McGrady', 'Kevin Durant', 'Stephen Curry', 'Vince Carter', 'Giannis Antetokounmpo', 'Kawhi Leonard', 'James Harden', 'Charles Barkley', 'Karl Malone', 'John Stockton', 'David Robinson', 'Brandon Roy', 'Dwyane Wade', 'Chris Webber', 'Patrick Ewing'],
  'nfl@60s': ['Johnny Unitas', 'Bart Starr', 'Joe Namath', 'Gale Sayers', 'O.J. Simpson', 'Walter Payton', 'Earl Campbell', 'Terry Bradshaw', 'Roger Staubach', 'Fran Tarkenton', 'Joe Montana', 'Dan Marino', 'John Elway', 'Lawrence Taylor', 'Jerry Rice', 'Joe Greene', 'Dick Butkus', 'Deacon Jones', 'Eric Dickerson', 'Bo Jackson', 'Barry Sanders', 'Jim Plunkett', 'Steve Largent', 'Tony Dorsett', 'Franco Harris', 'Kellen Winslow', 'Dan Fouts', 'Ken Stabler', 'Lance Alworth', 'Joe Theismann'],
  'nfl@90s': ['Peyton Manning', 'Tom Brady', 'Brett Favre', 'Barry Sanders', 'Jerry Rice', 'Emmitt Smith', 'Randy Moss', 'LaDainian Tomlinson', 'Marshall Faulk', 'Terrell Davis', 'Drew Brees', 'Aaron Rodgers', 'Adrian Peterson', 'Calvin Johnson', 'J.J. Watt', 'Ray Lewis', 'Reggie White', 'Deion Sanders', 'Patrick Mahomes', 'Lamar Jackson', 'Michael Vick', 'Kurt Warner', 'Steve Young', 'John Elway', 'Dan Marino', 'Troy Aikman', 'Ed Reed', 'Rob Gronkowski', 'Andrew Luck', 'Shaun Alexander'],
}
const B = await boot(), { C, E } = B
const lines = []
const say = s => { lines.push(s); console.log(s) }
const flags = []
for (const [sport, era] of [['bucket', '60s'], ['bucket', '90s'], ['nfl', '60s'], ['nfl', '90s']]) {
  if (ONLY.sport && ONLY.sport !== sport) continue
  if (ONLY.era && ONLY.era !== era) continue
  await C.ensureEra(sport, era)
  const D = E.eraData(sport, era), hoop = sport === 'bucket'
  // every man's seasons: { y, ovr, rank, team, age, g, line, hon }
  const arcs = new Map()
  for (let y = D.first; y <= D.last; y++) {
    const T = E.eraTable(sport, era, y), H = D.honors?.[y] ?? {}, L = D.lines?.[y] ?? {}, G = D.format?.[y]?.games ?? (hoop ? 82 : 14)
    const hon = i => { const o = []; if (H.mvp === i || (Array.isArray(H.mvp) && H.mvp.includes(i))) o.push('MVP'); if (hoop) { (H.allNba ?? []).forEach((t, k) => { if (t?.includes(i)) o.push(`AN${k + 1}`) }); if (H.allStar?.includes(i)) o.push('AS') } else { if (H.allPro1?.includes(i)) o.push('AP1'); else if (H.allPro2?.includes(i)) o.push('AP2'); if (H.proBowl?.includes(i)) o.push('PB'); if (H.opoy === i) o.push('OPOY'); if (H.dpoy === i) o.push('DPOY') } if (H.roy === i || H.oroy === i || H.droy === i || (Array.isArray(H.roy) && H.roy.includes(i))) o.push('ROY'); return o }
    for (const g of T.groups) {
      const list = (T.pool[g] ?? []).map(p => ({ p, ovr: T.realOvr(g, p) })).sort((a, b) => b.ovr - a.ovr)
      list.forEach(({ p, ovr }, k) => {
        const i = p.i; if (i == null) return
        const name = D.players[i].n
        if (!arcs.has(i)) arcs.set(i, { name, g, seasons: [] })
        const A = arcs.get(i)
        if (A.seasons.some(s => s.y === y)) return
        A.seasons.push({ y, ovr, rank: k + 1, team: p.team, age: p.age, g: L[i]?.[0] ?? null, G, line: L[i] ?? null, hon: hon(i), start: p.starter })
      })
    }
  }
  // production a season, on one scale for the man (his own best = 1): basketball (points + boards + assists) a game,
  // by minutes played; football by position from the line; linemen and defenders: none (honours only)
  const prod = (A, s) => {
    const l = s.line; if (!l) return null
    const share = Math.min(1, (l[0] ?? 0) / (s.G * 0.75))
    if (hoop) return (l[2] + 0.7 * l[3] + l[4]) * share
    const gq = A.g
    if (gq === 'qb') return Math.max(0, l[2] + 20 * l[3] - 40 * l[4] + 0.5 * l[5]) / s.G * share
    if (gq === 'rb') return Math.max(0, l[5] + l[8] + 20 * (l[6] + l[9])) / s.G * share
    if (gq === 'wr' || gq === 'te') return Math.max(0, l[8] + 20 * l[9]) / s.G * share
    return null
  }
  say(`\n===== ${sport} ${era} (${D.first}-${D.last}) =====`)
  const track = new Set(TRACK[`${sport}@${era}`] ?? [])
  const names = flag('--names') ? new Set(flag('--names').split(';')) : null
  for (const [i, A] of arcs) {
    A.seasons.sort((a, b) => a.y - b.y)
    const max = Math.max(...A.seasons.map(s => s.ovr))
    const P = A.seasons.map(s => prod(A, s)), pmax = Math.max(0, ...P.filter(v => v != null))
    const show = names ? names.has(A.name) : args.includes('--all') ? max >= 90 : track.has(A.name)
    if (show) {
      say(`\n${A.name} (${A.g}) peak ${max}`)
      for (const [k, s] of A.seasons.entries()) {
        const l = s.line, st = !l ? '' : hoop ? `${l[0]}g ${l[1]}mp ${l[2]}p ${l[3]}r ${l[4]}a` : A.g === 'qb' ? `${l[0]}g ${l[2]}y ${l[3]}td ${l[4]}int` : A.g === 'rb' ? `${l[0]}g ${l[5]}ry ${l[6]}td ${l[8]}recy` : A.g === 'wr' || A.g === 'te' ? `${l[0]}g ${l[7]}c ${l[8]}y ${l[9]}td` : `${l[0]}g`
        say(`  ${s.y} ${String(s.team).padEnd(4)} age ${s.age} ovr ${s.ovr} (#${s.rank}) ${P[k] != null && pmax ? `prod ${Math.round(P[k] / pmax * 100)}%` : ''} ${st} ${s.hon.join(',')}`)
      }
    }
    if (max < 88 || A.seasons.length < 2) continue
    // FLAGS
    const tag = `${sport}/${era} ${A.name}`
    for (const [k, s] of A.seasons.entries()) {
      const rel = P[k] != null && pmax ? P[k] / pmax : null, honored = s.hon.some(h => /MVP|AN1|AP1|OPOY|DPOY/.test(h))
      if (s.age <= 22 && k === 0 && s.ovr >= max - 1 && !honored) flags.push(`${tag}: rookie at his best (${s.y}, age ${s.age}, ${s.ovr} of ${max})`)
      if (rel != null && s.ovr >= max - 2 && rel < 0.45 && s.line && s.line[0] < s.G * 0.4) flags.push(`${tag}: ${s.y} ${s.ovr} of ${max} in a ${s.line[0]}-game season`)
      else if (rel != null && s.ovr >= max - 2 && rel < 0.5 && s.age >= 30 && !honored) flags.push(`${tag}: ${s.y} age ${s.age} still ${s.ovr} of ${max} on ${Math.round(rel * 100)}% of his best production`)
    }
    // a saw: a season 6+ under both of its neighbours, and back (where the file says he played most of the year: a real
    // year lost to an injury is a fair dip)
    for (let k = 1; k + 1 < A.seasons.length; k++) {
      const a = A.seasons[k - 1], b = A.seasons[k], c = A.seasons[k + 1]
      if (a.y !== b.y - 1 || c.y !== b.y + 1) continue
      const gp = D.gp?.[b.y]?.[i] ?? b.line?.[0] ?? null
      if (gp != null && gp < 0.6 * b.G) continue
      if (b.ovr <= Math.min(a.ovr, c.ovr) - 6) flags.push(`${tag}: saw ${a.y}-${c.y} ${a.ovr} ${b.ovr} ${c.ovr} (${A.g})`)
    }
    // the gap between the rating peak and the production peak (skill men and basketball)
    if (pmax) {
      const yo = A.seasons.filter(s => s.ovr >= max - 1).map(s => s.y), yp = A.seasons.filter((s, k) => P[k] != null && P[k] >= pmax * 0.9).map(s => s.y)
      const d = Math.min(...yo.flatMap(a => yp.map(b => Math.abs(a - b))))
      if (d >= 3) flags.push(`${tag}: rating peak ${yo.join('/')} vs production peak ${yp.join('/')}`)
    }
    // a gap year inside the file (a season out: injury, another league, retirement and comeback)
    for (let k = 1; k < A.seasons.length; k++) { const a = A.seasons[k - 1], b = A.seasons[k]; if (b.y - a.y > 1) A.gaps = [...(A.gaps ?? []), `${a.y + 1}${b.y - a.y > 2 ? `-${b.y - 1}` : ''}`] }
    if (A.gaps && track.has(A.name)) say(`  (${A.name}: out of the file ${A.gaps.join(', ')})`)
  }
}
say(`\n===== FLAGS (${flags.length}) =====`)
for (const f of flags) say(f)
if (OUT) fs.writeFileSync(OUT, lines.join('\n') + '\n')
await B.server.close(); process.exit(0)
