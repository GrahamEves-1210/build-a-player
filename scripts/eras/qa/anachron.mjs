// QA: every harvested string against a table of words and the first season each is true in. A hit is a string seen
// in a season BEFORE the word existed. (Seasons: football the year; basketball the year the season STARTS.)
//   node scripts/eras/qa/anachron.mjs <nfl-60s|nfl-90s|bucket-60s|bucket-90s> [max examples per rule=6]
import fs from 'node:fs'
const [file, maxArg] = process.argv.slice(2), MAX = Number(maxArg ?? 6)
const rows = JSON.parse(fs.readFileSync(`scripts/eras/qa/out/strings-${file}.json`, 'utf8'))
const nfl = file.startsWith('nfl')
const NEVER = 9999
// [label, regex, first season it is true (nfl), (bucket)]
const RULES = [
  ['three-pointer', /three-point|3-point|from deep|beyond the arc|from three|\bthrees?\b(?! (games|nights|weeks|years|seasons|starts|straight|of|in a row|more|times|teams|picks|sacks|catches|days|months|wins|losses|touchdowns|snaps|plays|quarters|minutes|fouls|rebounds|assists|points|steals|blocks|shots|men|defenders|clubs|rounds|downs|trials|drills))|\b3PT\b|\b3P%|\btriples?\b|corner three|arc\b|stretch (big|four|five)|floor spacing|spacing|shooters/i, NEVER, 1979],
  ['long twos / shot chart / analytics', /long twos|shot chart|analytics|efficien|true shooting|per-36|plus-minus|usage rate|advanced stat|expected points|EPA|next gen|PFF|win probability|DVOA|QBR/i, 2006, 2008],
  ['social media / internet', /social media|online|internet|podcast|viral|twitter|tweet|instagram|tiktok|hashtag|trending|group chat|\bDMs?\b|smartphone|cell ?phone|\btexts?\b (him|her|his|back)|texted|\bemail|website|blog|message board|streaming|youtube|notifications?|\bapp\b|mentions/i, 2005, 2005],
  ['talk radio / cable TV / ESPN', /talk radio|sports radio|ESPN|SportsCenter|cable|highlight reel|highlight show|24-hour/i, 1980, 1980],
  ['load management / minutes limit', /load management|minutes limit|minutes restriction|pitch count|snap count|rest day|maintenance day|sports science|analytics staff/i, 2010, 2012],
  ['NIL / transfer portal', /\bNIL\b|transfer portal/i, 2021, 2021],
  ['play-in', /play-in/i, NEVER, 2020],
  ['supermax / max deal', /supermax|max contract|max deal|\bmax\b (money|extension|offer)|rookie scale|fifth-year option|team option|player option|luxury tax|mid-level|bird rights/i, 2011, 1984],
  ['franchise tag', /franchise tag|transition tag/i, 1993, NEVER],
  ['salary cap', /salary cap|cap space|cap room|cap hit|under the cap|cap casualty|\bthe cap\b/i, 1994, 1984],
  ['free agency', /free agen/i, 1993, 1988],
  ['agent', /\bagent\b/i, 1970, 1970],
  ['combine / pro day', /combine|pro day|40-yard|forty time|three-cone|wonderlic/i, 1982, 2000],
  ['two-point conversion', /two-point|2-point conv|going for two|go for two/i, 1994, NEVER],
  ['overtime (NFL regular season)', /overtime|\bOT\b/i, 1974, 0],
  ['wild card', /wild.card/i, 1970, NEVER],
  ['Lombardi Trophy', /lombardi/i, 1970, NEVER],
  ['AFC / NFC', /\bAFC\b|\bNFC\b/, 1970, NEVER],
  ['instant replay / challenge', /instant replay|replay review|challenge flag|booth review|under review|coach'?s challenge|upheld|overturned/i, 1986, 2002],
  ['Pro Bowl (AFL clubs had the AFL All-Star Game: listed for a look)', /pro bowl/i, 1970, NEVER],
  ['dunk contest', /dunk contest|slam dunk contest/i, NEVER, 1983],
  ['three-point contest', /3-point contest|three-point contest/i, NEVER, 1985],
  ['Sixth Man / DPOY / MIP', /sixth man|defensive player of the year|most improved/i, 1971, 1982],
  ['Comeback Player / OPOY', /comeback player|offensive player of the year/i, 1972, 1980],
  ['sneakers / shoe deal / endorsements', /sneaker|shoe deal|shoe contract|signature shoe|shoe company|endorsement|commercial|brand\b/i, 1984, 1971],
  ['modern medicine', /lisfranc|turf toe|high ankle|tommy john|\bMRI\b|\bACL\b|\bMCL\b|\bPCL\b|meniscus|concussion protocol|protocol|scope|arthroscop|PRP|plantar fasci|labrum|rotator cuff|stinger|hamstring strain/i, 1982, 1982],
  ['17-game / 82-game talk', /17.game|\b17 games|82.game|\b82 games|16.game|\b16 games|14.game/i, 0, 0],
  ['today-year', /\b20[2-3]\d\b/, 2020, 2020],
  ['modern slang', /\bGOAT\b|G\.O\.A\.T|clutch gene|bag\b|bucket getter|\bhooper|\bdawg\b|him\.$|built different|lowkey|vibes|locked in|unicorn|positionless|small.ball|pace and space|3-and-D|three-and-D|stretch|iso\b|heat check|poster(ized)?|ankle.breaker|drop coverage|switch everything|RPO|run-pass option|read option|wildcat|spread offense|nickel|dime package|edge rusher|\bedge\b|pass rush win|shotgun|no-huddle|west coast offense|zone blitz|cover.?2|tampa.?2|slot corner|slot receiver|\bslot\b|three-technique|pick.?six|red zone|play.action|bubble screen|jet sweep|back-shoulder|mesh\b/i, 0, 0],
  ['money words', /\$\d[\d,.]*\s?(M|million|B|billion)\b/i, 0, 0],
  ['helmet radio / tablets / headset', /headset|tablet|helmet radio|green dot|sideline tablet|film on (his|the) (ipad|tablet|laptop|phone)|ipad|laptop/i, 1994, 2000],
  ['G League / two-way / one-and-done / AAU', /g.league|d.league|two-way deal|two-way contract|one-and-done|\bAAU\b|practice squad|waiver wire|injured reserve|\bIR\b|PUP list/i, 1990, 2002],
  ['domes / turf', /\bdome\b|artificial turf|astroturf|retractable/i, 1968, 0],
  ['shot clock / 24', /shot clock/i, 0, 0],
  ['null/undefined/NaN', /\bundefined\b|\bNaN\b|\bnull\b|\[object|Infinity|QA-HELPER-THREW/, NEVER, NEVER],
  ['You / Your', /\b(You|Your|you|your)\b/, NEVER, NEVER],
  ['(b. year) artifact', /\(b\. [\d?]+\)/, NEVER, NEVER],
]
for (const [label, re, yN, yB] of RULES) {
  const from = nfl ? yN : yB
  const hits = rows.filter(r => re.test(r.text) && r.lo < from)
  if (!hits.length) continue
  const seasonsText = h => `[${h.lo}-${h.hi} x${h.n}]`
  console.log(`\n## ${label} (true from ${from === NEVER ? 'never in this file / always a look' : from}): ${hits.length} distinct strings, seen ${hits.reduce((s, h) => s + h.n, 0)} times`)
  for (const h of hits.sort((a, b) => a.lo - b.lo).slice(0, MAX)) console.log(`   ${seasonsText(h)} ${h.path} :: ${h.text.slice(0, 330)}`)
}
