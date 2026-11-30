// The leagues' marks and the plain words the clean build (and the app) uses for them (the owner, 2026-11-17).
// No imports: lib/appTerms.js runs these on every piece of text on the page, and scripts/clean-dist.mjs on the
// built HTML (titles, descriptions, the prerendered pages) when the clean build is on (scripts/clean-flag.mjs).
const LEAGUE_SPORT = { NFL: 'football', NBA: 'basketball', MLB: 'baseball' }
const BOWL_CITY = { Orange: 'Miami', Sugar: 'Crescent City', Fiesta: 'Glendale', Cotton: 'Arlington', Peach: 'Atlanta', Citrus: 'Orlando',
  ReliaQuest: 'Tampa', 'Pop-Tarts': 'Central Florida', "Duke's Mayo": 'Charlotte', Xbox: 'North Texas', 'GameAbove Sports': 'Detroit',
  '68 Ventures': 'Mobile', 'Famous Idaho Potato': 'Boise', Pinstripe: 'Bronx', Fenway: 'Boston',
  // (the bowls' own names are their marks too: the ones that aren't just a place go by their cities; owner 11-30)
  Alamo: 'San Antonio', Gator: 'Jacksonville', Holiday: 'San Diego', 'Music City': 'Nashville', Liberty: 'Memphis', Sun: 'El Paso',
  Military: 'Annapolis', 'Armed Forces': 'Fort Worth', Independence: 'Shreveport', 'First Responder': 'Dallas', Cure: 'Florida',
  Camellia: 'Montgomery' }
const FLIGHT = { 'Premier League': 'English', Bundesliga: 'German', 'Serie A': 'Italian', 'Ligue 1': 'French', 'La Liga': 'Spanish' }
// the domestic cups and the continental championships by what they are (the federations' marks; owner 11-30)
const CUP = { 'FA Cup': 'English Cup', 'Copa del Rey': 'Spanish Cup', 'Coppa Italia': 'Italian Cup', 'DFB-Pokal': 'German Cup',
  'Coupe de France': 'French Cup', 'Intertoto Cup': 'Continental summer cup', 'Copa América': 'South American Championship',
  'Africa Cup of Nations': 'African Championship', AFCON: 'African Championship', 'Asian Cup': 'Asian Championship',
  'Gold Cup': 'North American Championship', Euros: 'European Championship', 'Serie B': 'Italian second division',
  'Ligue 2': 'French second division', Eredivisie: 'Dutch top flight' }
const CUP_THE = new Set(['Serie B', 'Ligue 2', 'Eredivisie', 'AFCON'])
const CUP_RE = Object.keys(CUP).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
// The awards named for a man (the foundations' and the clubs' marks): what each one is for. College football's and
// college basketball's; Heisman, Naismith and Wooden have their own rules below.
const AWARD = {
  "Davey O'Brien": 'Quarterback of the Year', 'Doak Walker': 'Running Back of the Year', 'Fred Biletnikoff': 'Receiver of the Year',
  Biletnikoff: 'Receiver of the Year', 'John Mackey': 'Tight End of the Year', Mackey: 'Tight End of the Year',
  Maxwell: 'Outstanding Player of the Year', 'Walter Camp': "Coaches' Player of the Year",
  'Chuck Bednarik': 'Defensive Player of the Year', Bednarik: 'Defensive Player of the Year',
  'Bronko Nagurski': "Writers' Defensive Player of the Year", Nagurski: "Writers' Defensive Player of the Year",
  Outland: 'Interior Lineman of the Year', Lombardi: 'Lineman of the Year',
  'Ted Hendricks': 'Defensive End of the Year', Hendricks: 'Defensive End of the Year',
  'Paycom Jim Thorpe': 'Defensive Back of the Year', 'Jim Thorpe': 'Defensive Back of the Year', Thorpe: 'Defensive Back of the Year',
  'Dick Butkus': 'Linebacker of the Year', Butkus: 'Linebacker of the Year', 'Lott IMPACT': 'Defensive Impact Player of the Year',
  'Ronnie Lott': 'Defensive Impact Player of the Year', Lott: 'Defensive Impact Player of the Year', 'Paul Hornung': 'Most Versatile Player', Hornung: 'Most Versatile Player',
  'William V. Campbell': 'Scholar-Athlete of the Year', Campbell: 'Scholar-Athlete of the Year', Morris: 'Conference Lineman of the Year',
  'Lou Groza': 'Kicker of the Year', 'Ray Guy': 'Punter of the Year', 'Dave Rimington': 'Center of the Year', Rimington: 'Center of the Year',
  'Johnny Unitas Golden Arm': 'Senior Quarterback of the Year',
  'Bob Cousy': 'Point Guard of the Year', 'Jerry West': 'Shooting Guard of the Year', 'Julius Erving': 'Small Forward of the Year',
  'Karl Malone': 'Power Forward of the Year', 'Kareem Abdul-Jabbar': 'Center of the Year', 'Wayman Tisdale': 'Freshman of the Year',
}
// (said bare after "the", as the voters and the beat writers do: "the Bednarik, Thorpe and Nagurski", "the Outland")
const AWARD_BARE = new Set(["Davey O'Brien", 'Doak Walker', 'Biletnikoff', 'Mackey', 'John Mackey', 'Maxwell', 'Walter Camp', 'Bednarik',
  'Chuck Bednarik', 'Nagurski', 'Bronko Nagurski', 'Outland', 'Ted Hendricks', 'Hendricks', 'Thorpe', 'Jim Thorpe', 'Butkus'])
const AWARD_UP = Object.fromEntries(Object.entries(AWARD).map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]))
const AWARD_BARE_UP = new Set([...AWARD_BARE].map(k => k.toUpperCase()))
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// one name, or a list of them ("Bednarik and Lombardi Awards"), with Award / Trophy after it or "the" (or a bracket) before it
const awardRule = (names, bare, the, sep, suffix) => {
  const alt = Object.keys(names).sort((a, b) => b.length - a.length).map(esc).join('|'), one = new RegExp(alt, 'g')
  return [new RegExp(`(${the}|\\()?\\b(${alt})((?:${sep}(?:${alt}))*)( (?:${suffix}))?\\b(?! [Tt]eams?\\b| TEAMS?\\b)`, 'g'),
    (m, lead, first, rest, suffix, at, str) => {
      // (bare, only a name the voters say bare, and not a club's or a team's name: "the Maxwell Club" stays)
      if (!suffix && !(lead && !/^ [A-Z]/.test(str.slice(at + m.length)) && [first, ...rest.split(new RegExp(sep)).filter(Boolean)].every(n => bare.has(n)))) return m
      // (the Lombardi Trophy is the pro champions': the rule for it is below)
      if (/LOMBARDI/i.test(first + rest) && !/^ award/i.test(suffix ?? '')) return m
      return (lead ?? '') + (first + rest).replace(one, n => names[n])
    }, CLEAN_ONLY]
}

// (a disclaimer names the leagues to say who we're not: it keeps every name)
export const DISCLAIMER = /affiliated|endorsed|trademark|licensed|n't connected to|not connected to|commercial relationship/i

// The rules marked CLEAN_ONLY came with the clean build (soccer's and college's marks, lists of leagues): the app
// (lib/appTerms.js) uses them only when it's the clean build, so the app's own copy stays as it was.
export const CLEAN_ONLY = 'clean'

// ── league marks ─────────────────────────────────────────────────────────────────────────────────────────────
// order matters: the longer phrase first
export const TERM_MAP = [
  // soccer's competitions and awards (the longer phrase first)
  [/\b(?:FIFA |the FIFA )?World Cups\b/g, 'World Championships', CLEAN_ONLY],
  [/\b(?:FIFA )?World Cup\b/g, 'World Championship', CLEAN_ONLY],
  [/\b(?:FIFA )?WORLD CUPS?\b/g, m => (m.endsWith('S') ? 'WORLD CHAMPIONSHIPS' : 'WORLD CHAMPIONSHIP'), CLEAN_ONLY],
  [/\b(?:UEFA )?Champions League\b/g, 'Continental Cup', CLEAN_ONLY],
  [/\b(?:UEFA )?CHAMPIONS LEAGUE\b/g, 'CONTINENTAL CUP', CLEAN_ONLY],
  [/\b(?:UEFA )?Europa League\b/g, 'Continental Trophy', CLEAN_ONLY],
  [/\b(?:UEFA )?(?:Europa )?Conference League\b/g, 'Continental Shield', CLEAN_ONLY],
  [/\b(?:UEFA )?(?:EUROPA )?CONFERENCE LEAGUE\b/g, 'CONTINENTAL SHIELD', CLEAN_ONLY],
  // UEFA's abbreviations (owner 11-30: the clean build names no competition's marks)
  [/\bUECL\b/g, 'CS', CLEAN_ONLY],
  [/\bUCL\b/g, 'CC', CLEAN_ONLY],
  [/\bUEL\b/g, 'CT', CLEAN_ONLY],
  [/\b(?:UEFA )?EUROPA LEAGUE\b/g, 'CONTINENTAL TROPHY', CLEAN_ONLY],
  [/\bBallon d['’]Ors?\b/g, m => (m.endsWith('s') ? 'Player of the Year awards' : 'Player of the Year'), CLEAN_ONLY],
  [/\bBALLON D['’]ORS?\b/g, m => (m.endsWith('S') ? 'POY AWARDS' : 'PLAYER OF THE YEAR'), CLEAN_ONLY],
  // (a noun after it makes it an adjective: "a Premier League club" → "an English top-flight club")
  // (the second tier first: "the 2. Bundesliga")
  [/\b(?:([Tt]he) )?2\. Bundesliga\b/g, (m, the) => (the ? the + ' ' : '') + 'German second division', CLEAN_ONLY],
  [/\b(?:THE )?2\. BUNDESLIGA\b/g, m => (m.startsWith('THE') ? 'THE ' : '') + 'GERMAN SECOND DIVISION', CLEAN_ONLY],
  [/\b(?:(an?|An?) )?(?:the )?(Premier League|Bundesliga|Serie A|Ligue 1|La Liga)\b( (?=(?:clubs?|titles?|sides?|teams?|seasons?|records?|champions?|history|debut|careers?|football|goals|games?|match(?:es)?|winners?|play|defenders?|strikers?|players?|form|table|race|minutes|starts?)\b)[a-z])?/g, (m, a, l, next) =>
    (a ? (/[AEIOU]/.test(FLIGHT[l][0]) ? a[0] + 'n ' : a[0] + ' ') : /^[Tt]he|^La/.test(m) || !next ? 'the ' : '') + FLIGHT[l] + (next ? ' top-flight' + next : ' top flight'), CLEAN_ONLY],
  [/\b(PREMIER LEAGUE|BUNDESLIGA|SERIE A|LIGUE 1|LA LIGA)\b/g, (m, l) => `${FLIGHT[l.replace(/\w+/g, w => w[0] + w.slice(1).toLowerCase())]?.toUpperCase() ?? 'TOP'} TOP FLIGHT`, CLEAN_ONLY],
  // (the Ballon d'Or's young player's award)
  [/\b(?:the )?Kopa Trophy\b/g, m => (m.startsWith('the') ? 'the ' : '') + 'Young Player of the Year', CLEAN_ONLY],
  [/\bKOPA TROPHY\b/g, 'YOUNG PLAYER OF THE YEAR', CLEAN_ONLY],
  [/\bUEFA\b/g, 'European', CLEAN_ONLY],
  [/\bFIFA\b/g, (m, i, s) => (/[a-z]/.test(s) ? 'world' : 'WORLD'), CLEAN_ONLY],
  // the cups, the second divisions and the other confederations' championships: "the 1987 FA Cup final" → "the 1987
  // English Cup final", "the Euros, the Copa América or AFCON" → "the European Championship, the South American ..."
  // (a league goes with "the": "went down to Serie B" → "went down to the Italian second division"; a title alone takes capitals)
  // ("won three FA Cups" → "won three English Cups")
  [new RegExp(`\\b(${CUP_RE})(s?)(?![\\w-])`, 'g'), (m, c, pl, at, str) => (str === m && CUP_THE.has(c) ? CUP[c].replace(/\b[a-z]/g, x => x.toUpperCase())
    : (CUP_THE.has(c) && !/\b(?:the|a|an|The|A|An) $/.test(str.slice(0, at)) ? 'the ' : '') + CUP[c] + (pl && /Cup$/.test(CUP[c]) ? 's' : pl)), CLEAN_ONLY],
  [new RegExp(`\\b(${CUP_RE.toUpperCase()})(?![\\w-])`, 'g'), (m, c) => CUP[Object.keys(CUP).find(k => k.toUpperCase() === c)].toUpperCase(), CLEAN_ONLY],
  // the scoring titles named for a man or a paper's trophy (Marca's Pichichi and Zarra, kicker's cannon, the ESM's Golden
  // Shoe): "the Pichichi" → "the scoring title", a card's title → "Top Scorer"
  [/\bPichichi trophies\b/g, 'scoring titles', CLEAN_ONLY],
  [/\b(?:([Tt]he) )?(?:Pichichi(?: Trophy)?|Torjägerkanone)\b/g, (m, the) => (the ? `${the} scoring title` : 'Top Scorer'), CLEAN_ONLY],
  [/\b(?:PICHICHI|TORJÄGERKANONE)\b/g, 'TOP SCORER', CLEAN_ONLY],
  [/\bZarra Trophy\b/g, "Spanish scorers' trophy", CLEAN_ONLY],
  [/\b(?:European )?Golden Shoe\b/g, 'European scoring title', CLEAN_ONLY],
  [/\b(?:EUROPEAN )?GOLDEN SHOE\b/g, 'EUROPEAN SCORING TITLE', CLEAN_ONLY],
  // (the World Cup's best player: FIFA's award; the Golden Boot is the game's own word for any scoring title and stays)
  [/\bGolden Balls?\b/g, m => (m.endsWith('s') ? 'Players of the Tournament' : 'Player of the Tournament'), CLEAN_ONLY],
  [/\bGOLDEN BALLS?\b/g, m => (m.endsWith('S') ? 'PLAYERS OF THE TOURNAMENT' : 'PLAYER OF THE TOURNAMENT'), CLEAN_ONLY],
  // college football and basketball's marks
  // the awards named for a man: "Bednarik and Lombardi Awards 2004" → "Defensive Player of the Year and Lineman of the
  // Year 2004", "the Bednarik, Thorpe and Nagurski" → "the Defensive Player of the Year, Defensive Back of the Year and ..."
  // (before the pro trophy's rule: the college Lombardi Award is a lineman's)
  awardRule(AWARD, AWARD_BARE, '[Tt]he ', '(?:, (?:and )?|,? and )', '[Aa]wards?|[Tt]roph(?:y|ies)'),
  awardRule(AWARD_UP, AWARD_BARE_UP, 'THE ', '(?:, (?:AND )?|,? AND )', 'AWARDS?|TROPH(?:Y|IES)'),
  // the NCAA's tournament marks: Selection Sunday, the First Four, the NIT
  [/\bNCAA Tournament\b/g, 'National Tournament', CLEAN_ONLY],
  [/\bNCAA TOURNAMENT\b/g, 'NATIONAL TOURNAMENT', CLEAN_ONLY],
  [/\bSelection Sunday\b/g, 'Selection Day', CLEAN_ONLY],
  [/\bSELECTION SUNDAY\b/g, 'SELECTION DAY', CLEAN_ONLY],
  [/\bFirst Four\b/g, 'Opening Round', CLEAN_ONLY],
  [/\bFIRST (?:FOUR|4)\b(?![\w-])/g, m => (/4$/.test(m) ? 'OPENING RD' : 'OPENING ROUND'), CLEAN_ONLY],
  [/\bFINAL 4\b(?![\w-])/g, 'SEMIFINAL', CLEAN_ONLY],
  [/\bNIT \(National Invitation Tournament\)/g, 'Invitational', CLEAN_ONLY],
  [/\bNational Invitation Tournament\b/g, 'postseason Invitational', CLEAN_ONLY],
  [/\bNIT\b/g, (m, i, s) => (/[a-z]/.test(s) || s === 'NIT' ? 'Invitational' : 'INVITATIONAL'), CLEAN_ONLY],
  // the early-season events that carry a sponsor's, a resort's or a charity's name
  [/\bBattle 4 Atlantis\b/g, 'Bahamas Invitational', CLEAN_ONLY],
  [/\bJimmy V Classic\b/g, 'New York Classic', CLEAN_ONLY],
  [/\bCBS Sports Classic\b/g, 'Holiday Classic', CLEAN_ONLY],
  [/\bPlayers Era Festival\b/g, 'Las Vegas Invitational', CLEAN_ONLY],
  // the Senior Bowl (its own mark), the old conferences by their abbreviations as the others are
  [/\bSenior Bowl\b/g, 'senior all-star game', CLEAN_ONLY],
  [/\bPac-8\/10\b/g, 'P8/P10', CLEAN_ONLY],
  [/\bPac-(8|10)\b|\bPAC-(8|10)\b/g, (m, a, b) => `P${a ?? b}`, CLEAN_ONLY],
  [/\bBig (?:8|Eight)\b(?![\w-])|\bBIG (?:8|EIGHT)\b(?![\w-])/g, 'B8', CLEAN_ONLY],
  // the pro teams' own marks: an era's trademarked nickname, the Packers' Lambeau Leap, a creator's game
  [/ they called the Legion of Boom/g, '', CLEAN_ONLY],
  [/\bin the Legion of Boom\b/g, "in Seattle's secondary", CLEAN_ONLY],
  [/\bthe Legion of Boom\b/g, 'the Seattle secondary', CLEAN_ONLY],
  [/, the Greatest Show on Turf,/g, '', CLEAN_ONLY],
  [/\bthe Greatest Show on Turf\b/g, 'the record-setting offense', CLEAN_ONLY],
  [/\bthe Lambeau Leap\b/g, 'the leap into the end-zone stands', CLEAN_ONLY],
  [/\bLambeau Leap\b/g, 'end-zone leap', CLEAN_ONLY],
  [/\bthe Sixers\b/g, 'Philadelphia', CLEAN_ONLY],
  [/\bMadden creator\b/g, 'Football game creator', CLEAN_ONLY],
  [/\b(?:the )?College Football Playoff\b/g, m => (m.startsWith('the') ? 'the Playoff' : 'Playoff'), CLEAN_ONLY],
  [/\bCOLLEGE FOOTBALL PLAYOFF\b/g, 'PLAYOFF', CLEAN_ONLY],
  [/\bCFP\b/g, (m, i, s) => (/[a-z]/.test(s) ? 'Playoff' : 'PLAYOFF'), CLEAN_ONLY],
  [/\bSweet (?:16|Sixteen)\b(?![\w-])/g, 'regional semifinals', CLEAN_ONLY],
  [/\bSWEET (?:16|SIXTEEN)\b(?![\w-])/g, 'REGIONAL SEMIS', CLEAN_ONLY],
  [/\bElite (?:Eight|8)\b/g, 'regional final', CLEAN_ONLY],
  [/\bELITE (?:EIGHT|8)\b/g, 'REGIONAL FINAL', CLEAN_ONLY],
  // (an award named for him with its own title after it: "Naismith Defensive Player of the Year" keeps only the title)
  [/\b(?:Naismith|Wooden) (?=(?:Defensive|Coach|Men's|Women's|College|Prep|Legends)\b)/g, '', CLEAN_ONLY],
  [/\b(?:John R\. )?(?:Naismith|Wooden)(?: Award| Trophy)?(?: winners?)?\b/g, m => (/winners$/.test(m) ? 'Players of the Year' : 'Player of the Year'), CLEAN_ONLY],
  [/\b(?:JOHN R\. )?(?:NAISMITH|WOODEN)(?: AWARD| TROPHY)?\b/g, 'PLAYER OF THE YEAR', CLEAN_ONLY],
  [/\bRose Bowl, (?=Pasadena)/g, '', CLEAN_ONLY],   // (the stadium: "Rose Bowl, Pasadena, Calif." → "Pasadena, Calif.")
  [/\bRose Bowl\b/g, "New Year's Day bowl", CLEAN_ONLY],
  // the other playoff bowls and the sponsors' bowls go by their cities; the sponsors' stadiums leave only the city
  // ("State Farm Stadium, Glendale, Ariz." → "Glendale, Ariz.")
  [new RegExp(`\\b(${Object.keys(BOWL_CITY).sort((a, b) => b.length - a.length).map(b => esc(b).replace("'", "['’]")).join('|')}) Bowl\\b`, 'g'), (m, b) => BOWL_CITY[b.replace('’', "'")] + ' Bowl', CLEAN_ONLY],
  [/\b(?:State Farm Stadium|AT&T Stadium|Mercedes-Benz Stadium|Hard Rock Stadium|Caesars Superdome|Allegiant Stadium), /g, '', CLEAN_ONLY],
  // (the college arenas the rule below can't read: odd names, a city or state inside)
  [/(?:The Sandy and John Black Pavilion at Ole Miss|Memorial Gymnasium \(TN\)|The Barn by Blue Cross and Blue Shield of Minnesota|KFC Yum! Center|Moody Coliseum \(Dallas\)|CHI Health Center Omaha|Arena\-Auditorium|Michael J\. Hagan ['’]85 Arena|Credit Union 1 Arena), /g, '', CLEAN_ONLY],
  // every named stadium or arena (sponsors' names: SoFi, Ford, Gainbridge, T-Mobile...; owner 11-30) leaves its city:
  // "SoFi Stadium · Inglewood, Calif." → "Inglewood, Calif.", "Ford Field, Detroit" → "Detroit"
  [/\b(?:(?:[A-Z][\w&'’.-]*|&)\s){1,5}(?:Stadium|Arena(?:-Auditorium)?|Center|Centre|Field|Fieldhouse|Garden|Superdome|Dome|Coliseum|Pavilion|Forum|Pit|Spectrum|Hall|Gymnasium|Gym)(?:, | · )|\bFedExForum(?:, | · )(?=[A-Z])/g, '', CLEAN_ONLY],
  // the conferences by their abbreviations only (owner 11-25), the full name first
  [/\b(?:the )?Southeastern Conference\b/gi, 'SEC', CLEAN_ONLY],
  [/\b(?:the )?Atlantic Coast Conference\b/gi, 'ACC', CLEAN_ONLY],
  [/\bBig Ten(?: Conference)?\b|\bBIG TEN(?: CONFERENCE)?\b/g, 'B10', CLEAN_ONLY],
  [/\bBig 12(?: Conference)?\b|\bBIG 12(?: CONFERENCE)?\b/g, 'B12', CLEAN_ONLY],
  [/\bBig East(?: Conference)?\b|\bBIG EAST(?: CONFERENCE)?\b/g, 'BEC', CLEAN_ONLY],
  [/\bBig West(?: Conference)?\b|\bBIG WEST(?: CONFERENCE)?\b/g, 'BWC', CLEAN_ONLY],
  [/\bBig Sky(?: Conference)?\b|\bBIG SKY(?: CONFERENCE)?\b/g, 'BSC', CLEAN_ONLY],
  [/\bBig South(?: Conference)?\b|\bBIG SOUTH(?: CONFERENCE)?\b/g, 'BSO', CLEAN_ONLY],
  [/\bMountain West(?: Conference)?\b|\bMOUNTAIN WEST(?: CONFERENCE)?\b/g, 'MWC', CLEAN_ONLY],
  [/\bSun Belt(?: Conference)?\b|\bSUN BELT(?: CONFERENCE)?\b/g, 'SBC', CLEAN_ONLY],
  [/\bPac-12(?: Conference)?\b|\bPAC-12(?: CONFERENCE)?\b/g, 'P12', CLEAN_ONLY],
  [/\bAmerican Athletic Conference\b|\bAMERICAN ATHLETIC CONFERENCE\b/g, 'AAC', CLEAN_ONLY],
  [/\bMid-American Conference\b|\bMID-AMERICAN CONFERENCE\b/g, 'MAC', CLEAN_ONLY],
  [/\bConference USA\b|\bCONFERENCE USA\b/g, 'C-USA', CLEAN_ONLY],
  [/\bWest Coast Conference\b|\bWEST COAST CONFERENCE\b/g, 'WCC', CLEAN_ONLY],
  [/\bAtlantic 10(?: Conference)?\b|\bATLANTIC 10(?: CONFERENCE)?\b/g, 'A-10', CLEAN_ONLY],
  [/\bMissouri Valley Conference\b|\bMISSOURI VALLEY CONFERENCE\b/g, 'MVC', CLEAN_ONLY],
  // no FBS (owner 11-25): "All FBS schools" → "All top-division schools"
  [/\bFBS\b/g, (m, i, s) => (/[a-z]/.test(s) ? 'top-division' : 'TOP-DIVISION'), CLEAN_ONLY],
  // the network's name (its headshots, its power index): "ESPN's power index" → "the power index", "their ESPN headshots" → "their headshots"
  [/\b(?:[Tt]he )?ESPN['’]s\b/g, m => (m[0] === 'T' ? 'The' : 'the'), CLEAN_ONLY],
  [/\bESPN\s?/g, '', CLEAN_ONLY],
  [/\bAll-(NBA|NFL)\b/g, 'All-League', CLEAN_ONLY],
  [/\bALL-(NBA|NFL)\b/g, 'ALL-LEAGUE', CLEAN_ONLY],
  // (the word after it in any case, and past its number: "Super Bowl Champions", "SUPER BOWL LXII CHAMPIONS" → "Champions",
  // never "Championship Champions")
  [/\bSuper Bowl (?:[IVXLC]+ )?([Cc]hampions?|[Cc]hamps?|[Ww]inners?|[Tt]itles?|[Rr]ings?|MVPs?)\b/g, (m, w) => {
    const cap = /^[A-Z]/.test(w), l = w.toLowerCase(), C = t => (cap ? t.replace(/\b[a-z]/g, c => c.toUpperCase()) : t)
    return /^mvp/.test(l) ? `Championship ${w}` : /^title/.test(l) ? C(l === 'titles' ? 'championships' : 'championship') : /^ring/.test(l) ? C(`championship ${l}`) : w
  }],
  [/\bSUPER BOWL (?:[IVXLC]+ )?(CHAMPIONS?|CHAMPS?|WINNERS?|TITLES?|RINGS?|MVPS?)\b/g, (m, w) => (/^MVP/.test(w) ? `CHAMPIONSHIP ${w}` : /^TITLE/.test(w) ? w.replace('TITLE', 'CHAMPIONSHIP') : /^RING/.test(w) ? `CHAMPIONSHIP ${w}` : w)],
  [/\b(?:Super Bowl|NFL|NBA) Trophy\b/g, 'Championship Trophy'],
  // a league's champions are the league's: "NBA Champions" → "League Champions" (not "Pro Champions")
  [/\b(?:NFL|NBA|MLB) ([Cc]hampions?|[Cc]hamps?)\b/g, (m, w) => (/^C/.test(w) ? 'League ' : 'league ') + w],
  [/\b(?:NFL|NBA|MLB) (CHAMPIONS?|CHAMPS?)\b/g, 'LEAGUE $1'],
  [/\bSuper Bowls\b/g, 'Championships'],
  [/\bSuper Bowl\b/g, 'Championship'],
  [/\bSUPER BOWLS?\b/g, m => (m.endsWith('S') ? 'CHAMPIONSHIPS' : 'CHAMPIONSHIP')],
  [/\b([Aa]) Pro Bowl\b(?!ers?\b|s\b)/g, '$1n All-Star'],
  [/\bPro Bowlers?\b/g, m => (m.endsWith('s') ? 'All-Stars' : 'All-Star')],
  [/\bPro Bowls\b/g, 'All-Star selections'],
  [/\bPro Bowl\b/g, 'All-Star'],
  [/\bPRO BOWLS\b/g, 'ALL-STAR SELECTIONS'],
  [/\bPRO BOWL\b/g, 'ALL-STAR'],
  [/\b(?:the )?NBA Finals\b/g, m => (m.startsWith('the') ? 'the Finals' : 'Finals')],
  [/\bNBA FINALS\b/g, 'FINALS'],
  [/\bMarch Madness\b/g, 'the tournament'],
  [/\bMARCH MADNESS\b/g, 'THE TOURNAMENT'],
  [/\bFinal Four Most Outstanding Player\b/g, 'Tournament Most Outstanding Player'],
  [/\b([Aa]) Final Four\b/g, '$1 semifinal'],
  [/\b(?:the )?Final Four\b/g, m => (m.startsWith('the') ? 'the semifinals' : 'semifinals')],
  [/\bFINAL FOUR\b/g, 'SEMIFINALS'],
  [/\bHeisman(?: Trophy)?(?: winners?)?\b/g, m => (/winners$/.test(m) ? 'Players of the Year' : 'Player of the Year')],
  [/\bHEISMAN(?: TROPHY)?\b/g, 'PLAYER OF THE YEAR'],
  [/\bLombardi Gold\b/g, 'Trophy Gold'],
  // (the trophy, not a man named Lombardi or the college lineman's award)
  [/(?:\bVince |(?<![A-Z][a-z]+ )\b)Lombardi(?: Trophy)?\b(?! Awards?\b)/g, 'championship trophy'],
  [/\bLarry O'Brien(?: Trophy)?\b/g, 'championship trophy'],
  [/\bWorld Series\b/g, 'Championship Series'],
  [/\b(?:the )?(NFL|NBA|MLB) Draft\b/g, m => (m.startsWith('the') ? 'the Draft' : 'Draft')],
  [/\b(NFL|NBA|MLB) DRAFT\b/g, 'DRAFT'],
  // the leagues' own names
  // a list of them names the sports instead: "an NFL, NBA or soccer season" → "a pro football, pro basketball or soccer season"
  [/\b(?:(an?|An?) )?((?:NFL|NBA|MLB)(?:,? (?:or |and )?(?:NFL|NBA|MLB)\b)+)/g, (m, a, list) => (a ? a[0] + ' ' : '') + list.replace(/NFL|NBA|MLB/g, l => `pro ${LEAGUE_SPORT[l]}`), CLEAN_ONLY],
  [/\b(?:the|The) (NFL|NBA|MLB|NCAA)\b/g, m => (m[0] === 'T' ? 'The league' : 'the league')],
  [/\bTHE (NFL|NBA|MLB|NCAA)\b/g, 'THE LEAGUE'],
  [/\b(?:an|An) (NFL|NBA|MLB)\b/g, m => (m[0] === 'A' ? 'A pro' : 'a pro')],
  [/\b(NFL|NBA|MLB)(?=['’]s\b)/g, 'the league'],
  [/\bNCAA\b/g, 'college'],
  [/ \((NFL|NBA|MLB)\)/g, '', CLEAN_ONLY],
  [/\b(NFL|NBA|MLB)\b(?= [A-Z][a-z])/g, 'Pro', CLEAN_ONLY],
  [/\b(NFL|NBA|MLB)\b/g, (m, x, i, s) => (/[a-z]/.test(s) ? 'pro' : 'PRO')],
]

// the marks out of one piece of text (no team nicknames: those need the jersey index, lib/appTerms.js)
export function cleanTerms(text) {
  if (typeof text !== 'string' || text.length < 2 || DISCLAIMER.test(text)) return text
  let s = text
  for (const [re, to] of TERM_MAP) s = s.replace(re, to)
  return s
}
