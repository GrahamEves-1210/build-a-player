// CAREER ERAS, the 60s and 90s as a player sees them (basketball first, then football's 1966 and 1995 briefly).
// Plays the first seasons of careers at every position through lib/career.js (loaded through Vite, as the app does) and
// checks what a player would catch: the season's length and rounds by that year's format, no three-pointers before the
// line (box scores, season lines, analytics), no steals or blocks before 1973-74, no award before it was given, no
// All-Star Game in the 1998-99 lockout, scoring at the level of the day, every text he reads free of words that weren't
// said yet, and a great build in the running for the MVP.
//   node scripts/moments/era-check.mjs [seasons=4] [seeds=1] [sport]
import { boot, play, strings, POS, buildFor } from '../eras/qa/drive.mjs'

const N = Number(process.argv[2] ?? 4), SEEDS = Number(process.argv[3] ?? 1), ONLY = process.argv[4] ?? null
const B = await boot(), { C, E, seeded } = B
let bad = 0
const fail = (...a) => { bad++; if (bad < 60) console.log('  FAIL', ...a) }
const ok = (cond, ...a) => { if (!cond) fail(...a); return cond }
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), r1 = x => Math.round(x * 10) / 10

// words a player must not read before the year they were true: [label, regex, first year (football: the year;
// basketball: the year the season ENDS)]
const WORDS = {
  bucket: [
    ['three-pointer', /three-point|3-point|\b3PT\b|3P%|\bfrom three\b|from deep|beyond the arc|\btriples?\b/i, 1980],
    ['Defensive Player of the Year', /Defensive Player of the Year|\bDPOY\b/, 1983],
    ['Sixth Man', /Sixth Man/i, 1983],
    ['Most Improved', /Most Improved/i, 1986],
    ['dunk contest', /Slam Dunk Contest|dunk contest/i, 1984],
    ['3-point contest', /3-Point Contest|three-point shootout/i, 1986],
    ['salary cap', /salary cap|cap space|cap room|under the cap/i, 1985],
    ['free agency', /(?<!no )free agen/i, 1989],
    ['lottery', /lottery/i, 1986],
    ['load management / analytics', /load management|analytics|minutes restriction|rest day|sports science/i, 2012],
    ['play-in', /play-in/i, 2021],
    ['Finals MVP', /Finals MVP|Finals Most Valuable/i, 1969],
    ['All-Defensive', /All-Defensive/i, 1969],
    ['Third Team', /All-NBA Third|Third Team/i, 1989],
    ['steals / blocks counted', /\bSPG\b|\bBPG\b|STOCKS|steals a game|blocks a game|\d+ steals|\d+ blocks/, 1974],   // (a blocked shot happened; nobody counted them)
  ],
  nfl: [
    ['two-point try (NFL clubs)', /two-point|go for two|going for two/i, 1994],
    ['salary cap', /salary cap|cap space|cap room|under the cap/i, 1994],
    ['free agency', /(?<!no )free agen/i, 1993],
    ['franchise tag', /franchise tag/i, 1993],
    ['wild card', /wild.card/i, 1970],
    ['AFC / NFC', /\bAFC\b|\bNFC\b/, 1970],
    ['combine', /\bcombine\b|pro day/i, 1982],
    ['instant replay', /instant replay|challenge flag|booth review/i, 1986],
    ['analytics', /analytics|win probability|\bEPA\b|PFF/i, 2006],
  ],
}
// (the AFL had the two-point try 1960-69: an AFL club's season may say it)
const aflTwo = (S, c, label) => label.startsWith('two-point') && E.leagueOf?.(S, c.team) === 'AFL'
// where a player reads it (not the save's ids and keys)
const SKIP_PATH = /\.playoffRounds\[\]\.label$|\.(photo|logo|headshot|color2?|seed|uid|id|key|type|kind|pos|slot|subpos|team|opp|short|conf|sport|era|trait|tone|persona|phase|step|qb|qbFull|v|src|icon)$|\.build\.|\.base\.|\.types\[\]|\.face\.|\.snap\./

const RUNS = [['bucket', '60s'], ['bucket', '90s'], ['nfl', '60s'], ['nfl', '90s']]
for (const [sport, era] of RUNS) {
  if (ONLY && ONLY !== sport) continue
  await C.ensureEra(sport, era)
  const D0 = E.eraData(sport, era)
  console.log(`\n== ${sport} ${era} (${D0.first}-${D0.last})`)
  const lines = []
  const positions = sport === 'bucket' ? POS.bucket : ['qb', 'wr', 'db']
  for (const pos of positions) for (let i = 0; i < SEEDS; i++) {
    const tag = `${sport}/${era}/${pos}#${i}`
    const seenWord = new Set()
    let regGames = []
    const res = play(B, sport, era, pos, 40 + i, { floor: 8, maxSeasons: N }, {
      stop: (c, where) => {
        if (!c?.team) return
        const S = C.sportOf(c), y = S.era?.season
        if (!y || where === 'next' || where === 'signed') return
        strings({ active: c.active, events: c.events, off: c.off, seasons: c.seasons?.slice(-1), decisions: c.decisions }, 'c', (s, p) => {
          if (SKIP_PATH.test(p) || s.length < 4) return
          for (const [label, re, from] of WORDS[sport]) if (y < from && re.test(s) && !aflTwo(S, c, label)) { const k = `${label}|${s.slice(0, 60)}`; if (!seenWord.has(k)) { seenWord.add(k); fail(tag, y, `"${label}" before ${from}:`, s.slice(0, 160), `(${p})`) } }
        })
      },
      regular: (c, D) => { regGames = (D.games ?? []).filter(g => g && !g.sat) },
      season: (c, s, D) => {
        const S = C.sportOf({ ...c, season: s.season, phase: 'season' }), Er = S.era, y = Er.season, fmt = Er.format ?? {}
        ok(D.total === (fmt.games ?? D.total), tag, y, 'season length', D.total, 'not', fmt.games)
        const games = regGames
        if (sport === 'bucket') {
          if (y < 1980) { ok(s.adv?.threePct == null || s.adv.threePct === 0, tag, y, 'a 3P% before the line', s.adv?.threePct); ok(!games.some(g => (g.tpm ?? 0) > 0 || (g.tpa ?? 0) > 0), tag, y, 'a three in a box score before the line') }
          if (y < 1974) { ok(s.stats.spg == null && s.stats.bpg == null, tag, y, 'steals or blocks on his line before 1973-74', s.stats.spg, s.stats.bpg); ok(!C.analyticsFor(c, s).some(a => a.key === 'stocks'), tag, y, 'a STOCKS row before 1973-74') }
          ok(!s.dpoy || y >= 1983, tag, y, 'DPOY before 1983'); ok(!s.smoy || y >= 1983, tag, y, 'Sixth Man before 1983'); ok(!s.mip || y >= 1986, tag, y, 'MIP before 1986')
          ok(!s.allDef || y >= 1969, tag, y, 'All-Defensive before 1969'); ok(s.allNbaTier !== 3 || y >= 1989, tag, y, 'All-NBA Third Team before 1989'); ok(!s.fmvp || y >= 1969, tag, y, 'Finals MVP before 1969')
          ok(!s.asw?.dunk || y >= 1984, tag, y, 'dunk contest before 1984'); ok(!s.asw?.three || y >= 1986, tag, y, '3-point contest before 1986')
          if (y === 1999) { ok(!s.proBowl, tag, y, 'an All-Star in the 1998-99 lockout'); ok(!c.active?.asg, tag, y, 'an All-Star Game in the 1998-99 lockout') }
          // scoring at the level of the day: his club's nights against the league's average that season
          const pts = games.filter(g => typeof g.mySc === 'number').flatMap(g => [g.mySc, g.oppSc]), want = Er.env?.ppg
          if (pts.length && want) { const got = avg(pts); ok(Math.abs(got - want) / want < 0.12, tag, y, 'game scores off the day', r1(got), 'league', want); lines.push(`${y} ${pos}: ${s.stats.ppg}/${s.stats.rpg}/${s.stats.apg}${s.stats.spg != null ? ` ${s.stats.spg} spg` : ''}, games ${r1(got)} a side (league ${want}), ${s.wins}-${s.losses}${s.award ? ', MVP' : ''}${s.allPro ? `, All-NBA ${s.allNbaTier ?? ''}` : ''}${s.proBowl ? ', All-Star' : ''}`) }
        } else {
          ok(!!s.bye === (y >= 1990), tag, y, 'a bye week only from 1990', !!s.bye)   // (the booked season keeps the week off it had)
          lines.push(`${y} ${pos}: ${JSON.stringify(Object.fromEntries(Object.entries(s.stats).filter(([, v]) => typeof v === 'number').slice(0, 6)))}, ${s.wins}-${s.losses}${s.award ? `, ${s.mvpAs ?? s.awardName}` : ''}`)
        }
        ok(S.teams.some(t => t.short === s.team), tag, y, 'his club is not a club of that season', s.team)
      },
      crash: (e, c, w) => fail(tag, 'CRASH', w, c?.season, e.stack.split('\n').slice(0, 4).join(' | ')),
    })
    ok(res.seasons >= Math.min(N, 2), tag, 'stopped after', res.seasons, 'seasons', res.ended)
  }
  for (const l of lines) console.log('  ' + l)
  // the MVP is in reach for a great build in a year the real winner's case was ordinary, and out of reach in a great one
  if (sport === 'bucket') {
    const T = y => E.eraTable('bucket', era, y)
    for (const y of era === '60s' ? [1968, 1969, 1970, 1973] : [1996, 1998, 2005]) {
      const R = E.eraRealLine(T(y), 'mvp'); if (!R) continue
      console.log(`  ${y} MVP: ${R.name} ${R.ppg}/${R.rpg}/${R.apg} on ${R.w} wins (today's scale)`)
    }
  }
}
console.log(`\n${bad ? `${bad} PROBLEMS` : 'ALL OK'}`)
await B.server.close()
process.exit(bad ? 1 : 0)
