// QA: the named text offenders, counted over the four harvest files: for each, the seasons it was seen in before it
// was true, how many careers' worth of sightings, and one example.  node scripts/eras/qa/offenders.mjs
import fs from 'node:fs'
const FILES = ['nfl-60s', 'nfl-90s', 'bucket-60s', 'bucket-90s']
// [label, regex, true-from (football year), true-from (basketball: year the season starts), which sport: 'nfl' | 'bucket' | 'both']
const T = [
  ['three-pointer in the play ("from three", "hit a three", "behind the line", "become threes", "Pop out to the line")', /from three|hit a three|their three|behind the line|become threes|pop out to the line|step out to the line/i, 0, 1979, 'bucket'],
  ['"Too many long twos" / SHOT CHART card', /long twos|shot chart/i, 0, 2009, 'bucket'],
  // (switching every screen is not listed: the Celtics of the sixties did it. The words 'stretch big' and 'drop coverage' are the 2010s')
  ['STRETCH BIG / DROP COVERAGE / "Switch everything"', /stretch big|drop coverage|switch everything/i, 0, 2010, 'bucket'],
  ['load management: "A minutes limit", "sit him on back-to-backs", "sit one of the five"', /minutes limit|sit him on back-to-backs|sit one of the five|hold him to \d+ minutes/i, 0, 2011, 'bucket'],
  ['"free agency" before it existed', /in free agency|^(?!.*There is no free agency).*free agency\b/i, 1993, 1988, 'both'],
  ['"two stars signed in a week" / "spend big" (a market before free agency)', /two stars signed in a week|spend big/i, 1993, 1988, 'both'],
  // (the 40-yard dash is not listed: scouts timed it from the sixties)
  ['the combine: "Sat out the combine", "pro day", "3-cone drill"', /combine|pro day|3-cone|gauntlet drill/i, 1982, 2000, 'both'],
  ['OTAs', /\bOTAs\b/, 1995, 9999, 'nfl'],
  // (the playoffs always had overtime: the rounds' lines and the sim's own playoff run are not regular-season games)
  ['overtime deciding a regular-season NFL game', /overtime|in OT\b/i, 1974, 0, 'nfl-reg'],
  ['the green dot / radio helmet', /green dot|radio helmet/i, 2008, 9999, 'nfl'],
  ['concussion protocol / helmet-to-helmet', /concussion protocol|helmet-to-helmet/i, 2009, 9999, 'nfl'],
  ['Sunday Night / flexed to Sunday night', /sunday night/i, 1987, 9999, 'nfl'],
  ['Thursday Night / "Sunday to Thursday"', /thursday night|sunday to thursday/i, 2006, 9999, 'nfl'],
  ['PRIME TIME card', /prime time/i, 1970, 9999, 'nfl'],
  ['"the onside kick has been declared"', /onside kick has been declared/i, 2024, 9999, 'nfl'],
  ['"third day" of the draft', /third day/i, 2010, 9999, 'nfl'],
  ['shotgun / wide zone in the draft room', /shotgun|wide.zone/i, 1975, 9999, 'nfl'],
  ['JUGS machine', /jugs machine/i, 1973, 9999, 'nfl'],
  ['turf toe', /turf toe/i, 1976, 1976, 'both'],
  ['high ankle sprain', /high ankle/i, 1990, 1990, 'both'],
  ['veteran schedule: "Wednesdays off, limited on Thursday"', /wednesdays off/i, 2000, 9999, 'nfl'],
  ['"edge rusher" / EDGE as a position', /edge rusher|\bEDGE\d?\b/, 2005, 9999, 'nfl'],
  ['"target share" / targets counted', /target share|targets in (three|four) games/i, 1992, 9999, 'nfl'],
  ['long snapper re-signed', /long snapper/i, 1985, 9999, 'nfl'],
  ['"performance staff" / "strength staff" / "Player development coach"', /performance staff|strength staff|player development coach/i, 1985, 1990, 'both'],
  ['"rim protector"', /rim protector/i, 0, 2004, 'bucket'],
  ['"Triple-double" (the word)', /triple-double/i, 0, 1980, 'bucket'],
  ['shoe money printed in today\'s dollars ("$2M a year", "$6M a year")', /shoe.*\(\$\d+M a year\)|cleat.*\(\$\d+M a year\)|apparel deal \(\$\d+M/i, 1998, 1996, 'both'],
  ['club shown by its file code in a sentence ("the CAP are cruising", "over the SEA", "AT NJN")', /(the|over the|VS|AT) (CAP|SEA|BUF|NOJ|KCO|KCK|WSB|SDR|SDC|BAL|PHO|STL|CIN|NYN|NJN|SFW|CHH|VAN|NOH|NOK|BRK|CHO)\b( are| \.|\.|$)/, 9999, 9999, 'bucket-code'],
  ['"club" / "clubs" in a line a player reads (the owner: team / teams; a broken hand "in a club" is the cast)', /^(?!.*in a club).*\bclubs?\b/i, 9999, 9999, 'both'],
  ['a team by its file id (NOJ, KCO, SDR, NYN, WSB, BRK, CHO) anywhere a player reads', /\b(NOJ|KCO|KCK|SDR|SDC|NYN|WSB|BRK|CHO|NOH|NOK|CHH)\b/, 9999, 9999, 'bucket-code'],
  ['a team by its code in a sentence ("from the MIN", "from ATL for next year")', /from (the )?[A-Z]{2,3}\b( or| for|\.)/, 9999, 9999, 'both'],
  ['medical terms of a later day (torn ACL, MCL sprain, meniscus, Lisfranc, plantar fasciitis)', /torn ACL|MCL sprain|meniscus|Lisfranc|plantar fasciitis/i, 1985, 1984, 'both'],
  ['load management: a night off on a back-to-back, a minutes limit, the shot chart', /two back-to-backs|rest one of the starters/i, 0, 2011, 'bucket'],
  ['the agent wants an extension (before agents did the talking)', /the agent wants/i, 1975, 1974, 'both'],
  ['flexed to Sunday night / the short week to Thursday', /moves their game to sunday|sunday to thursday|flexed|four days to get a body right/i, 2006, 9999, 'nfl'],
  ['"special teams" coach or coordinator / "offensive coordinator" / private kicking coach', /special teams co|offensive coordinator|private kicking coach/i, 1970, 9999, 'nfl'],
  ['scheme words in the draft room (wide zone, run fit, cover 3, shallow cross, vertical set)', /wide.zone|run fit|sets vertical|shallow cross|cover (2|two|3|three)\b|hook zone/i, 1995, 9999, 'nfl'],
  ['steals / blocks / turnovers / threes counted before they were (SPG, BPG, 3P)', /\bSPG\b|\bBPG\b|\bstocks\b|3-point %|\b3PM\b|turnovers \/ game/i, 0, 1973, 'bucket'],
  ['EDGE labels after the voice (must be DE)', /\bEDGE\d\b/, 2005, 9999, 'nfl'],
  ['point guard / small forward / PG-SF labels before 1980', /point guard|shooting guard|small forward|power forward|\b(PG|SG|PF)\d?\b/, 0, 1979, 'bucket'],
  ['"(b. 19xx)" on a name', /\(b\. [\d?]+\)/, 9999, 9999, 'both'],
  ['a real man\'s invented injury / benching / trade (depth chart feed)', /(tears his|breaks his|is benched after|trade [A-Z][\w.'-]+ [A-Z][\w.'-]+ to the)/, 9999, 9999, 'both'],
]
const data = Object.fromEntries(FILES.map(f => [f, JSON.parse(fs.readFileSync(`scripts/eras/qa/out/strings-${f}.json`, 'utf8'))]))
const giants = { 'East Rutherford': 1976, Landover: 1997, Foxborough: 1971 }
for (const [label, re, yN, yB, which] of T) {
  const parts = []
  for (const f of FILES) {
    const nfl = f.startsWith('nfl')
    if (which === 'nfl' && !nfl) continue
    if ((which === 'bucket' || which === 'bucket-code') && nfl) continue
    if (which === 'nfl-reg' && !nfl) continue
    const from = nfl ? yN : yB
    // (not read by a player: rosters and fits (names), ids, the engine's own keys, and the director's raw objects, which the career voices before a screen reads them)
    let hits = data[f].filter(r => re.test(r.text) && !/^c\.(roster|fit|kept|offers\[\]\.fit|dealt|gone)|names\[\]|^D\.|\.(used|fired|seen|locked)\[\]|\.snap\.(games|last|poRun|base|final)|\.base\.|\.final\.(games|playoffRounds|bestGame|highlights)|\.(opponent|opp|from|to|tm|spot|g|group|subpos|label0)$|totals\.teams\[\]$|\.race\.[A-Z]+\.rows\[\]\.(g|team)$/.test(r.path))
    if (which === 'nfl-reg') hits = hits.filter(r => !/\.po\.|playoff|poRun/.test(r.path) && !/@playoff/.test(r.tag ?? ''))
    if (which === 'nfl-city') hits = hits.filter(r => { const m = r.text.match(/East Rutherford|Landover|Foxborough/); return m && r.lo < giants[m[0]] })
    else hits = hits.filter(r => r.lo < from)
    if (!hits.length) continue
    const lo = Math.min(...hits.map(h => h.lo)), hi = Math.max(...hits.map(h => Math.min(h.hi, which === 'nfl-city' ? h.hi : from - 1)))
    const ex = hits.sort((a, b) => b.n - a.n)[0]
    parts.push(`   ${f}: ${hits.length} distinct, first seen ${lo}${hi > lo && hi < 9000 ? `, still there in ${hi}` : ''} | e.g. [${ex.lo}-${ex.hi}] ${ex.path.replace('c.active.', '')}: "${ex.text.slice(0, 170)}"`)
  }
  if (parts.length) console.log(`* ${label}\n${parts.join('\n')}`)
}
