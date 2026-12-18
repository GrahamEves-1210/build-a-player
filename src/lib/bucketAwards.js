// Basketball season awards (Classic, All-Time and Salary Cap seasons): the MVP and Defensive Player of the Year races.
// One function for the sim's result (result.mvp / result.dpoy, what's saved and counted) and the awards the season page
// shows, so the two always agree. Seeded from the season itself: the same season always gets the same race.
//
// The race is a vote, not a lottery (owner 12-15: 18.7 / 8.2 / 3.7 won MVP). Each contender's season is a real MVP-level
// line for him, with his team's wins; the build is scored the same way and wins only with the best case in the league.
// MVP: points, then rebounds and assists, then the team's record (voters want a winner; missing the playoffs costs a lot).
// DPOY: blocks and steals, a little for the boards, a little for the record. A guard needs a historic steals year.

const PLACES = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th']
export const placeWord = n => PLACES[n - 1] ?? null

function seededRand(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  let s = h >>> 0
  return () => {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// The league's season lines: every contender's one line for the year, [lo, hi] ranges for
// { ppg, rpg, apg, spg, bpg, wins }. Drawn once a season (bucketLeagueLines) and shared by both races and the League
// Leaders list (lib/seasonFacts leaderBoard `lines`), so a player shows the same numbers everywhere on the page.
// Scoring, boards, assists and wins are the kind of season that wins or nearly wins MVP; steals and blocks his real ones.
const LINES_NOW = {
  'Shai Gilgeous-Alexander': ['SGA',         'OKC', { ppg: [30, 33],     rpg: [4.5, 5.5],   apg: [6, 7],       spg: [1.7, 2.1], bpg: [0.8, 1.0], wins: [58, 66] }],
  'Nikola Jokic':            ['Jokic',       'DEN', { ppg: [26, 29.5],   rpg: [11, 13],     apg: [9, 10.5],    spg: [1.4, 1.8], bpg: [0.6, 0.9], wins: [48, 57] }],
  'Luka Doncic':             ['Luka',        'LAL', { ppg: [28, 33],     rpg: [8, 9.5],     apg: [8, 9.5],     spg: [1.4, 1.8], bpg: [0.4, 0.6], wins: [47, 55] }],
  'Giannis Antetokounmpo':   ['Giannis',     'MIA', { ppg: [28, 31],     rpg: [10.5, 12],   apg: [5.5, 6.5],   spg: [0.9, 1.2], bpg: [1.0, 1.4], wins: [45, 53] }],
  'Victor Wembanyama':       ['Wemby',       'SAS', { ppg: [24, 28],     rpg: [10, 12.5],   apg: [3, 4.5],     spg: [1.0, 1.3], bpg: [2.9, 3.7], wins: [50, 60] }],
  'Cade Cunningham':         ['Cunningham',  'DET', { ppg: [25, 28],     rpg: [5.5, 7],     apg: [9, 10],      spg: [1.0, 1.4], bpg: [0.6, 0.9], wins: [52, 60] }],
  'Donovan Mitchell':        ['Mitchell',    'CLE', { ppg: [26, 29],     rpg: [4.5, 5],     apg: [5, 6],       spg: [1.3, 1.6], bpg: [0.2, 0.4], wins: [52, 62] }],
  'Jalen Brunson':           ['Brunson',     'NYK', { ppg: [26, 29],     rpg: [3, 3.5],     apg: [6.5, 7.5],   spg: [0.8, 1.0], bpg: [0.1, 0.3], wins: [50, 56] }],
  'Anthony Edwards':         ['Edwards',     'MIN', { ppg: [26, 29],     rpg: [5.5, 6.5],   apg: [4, 5],       spg: [1.1, 1.4], bpg: [0.5, 0.8], wins: [47, 54] }],
  'Tyrese Maxey':            ['Maxey',       'PHI', { ppg: [28, 31],     rpg: [4, 5],       apg: [6.5, 7.5],   spg: [1.7, 2.0], bpg: [0.4, 0.7], wins: [42, 50] }],
  'Chet Holmgren':           ['Holmgren',    'OKC', { ppg: [17, 19],     rpg: [8, 9],       apg: [2, 2.5],     spg: [0.6, 0.9], bpg: [2.0, 2.6], wins: [58, 66] }],
  'Evan Mobley':             ['Mobley',      'CLE', { ppg: [19, 21],     rpg: [9, 10],      apg: [3, 3.7],     spg: [0.8, 1.0], bpg: [1.5, 2.0], wins: [52, 62] }],
  'Jaren Jackson Jr.':       ['Jackson',     'UTA', { ppg: [19.5, 21.5], rpg: [5.5, 6.5],   apg: [1.8, 2.2],   spg: [1.1, 1.5], bpg: [2.2, 3.0], wins: [28, 38] }],
  'Rudy Gobert':             ['Gobert',      'MIN', { ppg: [11.5, 13],   rpg: [10.5, 12],   apg: [1.5, 2],     spg: [0.6, 0.9], bpg: [1.6, 2.1], wins: [47, 54] }],
  'Dyson Daniels':           ['Daniels',     'ATL', { ppg: [13.5, 15],   rpg: [5.5, 6],     apg: [5, 6],       spg: [2.4, 3.0], bpg: [0.6, 0.8], wins: [40, 48] }],
  'Amen Thompson':           ['A. Thompson', 'HOU', { ppg: [17, 19],     rpg: [7.5, 8.5],   apg: [3.5, 4.5],   spg: [1.4, 1.8], bpg: [1.2, 1.5], wins: [50, 56] }],
  'Bam Adebayo':             ['Adebayo',     'MIA', { ppg: [17.5, 19.5], rpg: [9.5, 10.5],  apg: [4, 4.5],     spg: [1.1, 1.3], bpg: [0.8, 1.0], wins: [45, 53] }],
}
// legends in the seasons they won it (or should have). The All-Time league is every franchise at its peak, so its race
// has sixteen: the six later MVPs (Durant, Kobe, Duncan, Giannis, Jokic, Harden) joined the first ten (owner 12-18,
// "too easy to get MVP" on All-Time). (Steals and blocks before 1973-74 weren't kept: Wilt's, Oscar's
// and Russell's are the best estimates, and only Russell's ever show, in a DPOY row)
const LINES_ALL = {
  'Michael Jordan':      ['Jordan',   'CHI', { ppg: [30, 35],   rpg: [5.5, 7],     apg: [5.5, 8],   spg: [2.3, 3.2], bpg: [0.8, 1.6], wins: [55, 72] }],
  'LeBron James':        ['LeBron',   'MIA', { ppg: [26.5, 30], rpg: [7, 8.5],     apg: [7, 8],     spg: [1.6, 2.0], bpg: [0.8, 1.1], wins: [58, 66] }],
  'Wilt Chamberlain':    ['Wilt',     'PHI', { ppg: [24, 34],   rpg: [22, 25],     apg: [5, 8],     spg: [1.0, 1.5], bpg: [3.5, 5.0], wins: [55, 68] }],
  'Kareem Abdul-Jabbar': ['Kareem',   'LAL', { ppg: [28, 35],   rpg: [14, 17],     apg: [3, 5],     spg: [1.0, 1.5], bpg: [3.0, 4.0], wins: [60, 69] }],
  'Magic Johnson':       ['Magic',    'LAL', { ppg: [20, 24],   rpg: [6, 8],       apg: [11, 12.5], spg: [1.7, 2.4], bpg: [0.3, 0.6], wins: [62, 65] }],
  'Larry Bird':          ['Bird',     'BOS', { ppg: [24, 30],   rpg: [9, 11],      apg: [6.5, 7.6], spg: [1.6, 2.0], bpg: [0.6, 0.9], wins: [62, 67] }],
  'Oscar Robertson':     ['Oscar',    'MIL', { ppg: [29, 31],   rpg: [9.5, 11],    apg: [10, 11],   spg: [1.0, 1.5], bpg: [0.1, 0.3], wins: [55, 60] }],
  "Shaquille O'Neal":    ['Shaq',     'LAL', { ppg: [28, 30],   rpg: [13, 14],     apg: [3.5, 4],   spg: [0.5, 0.7], bpg: [2.8, 3.0], wins: [62, 67] }],
  'Hakeem Olajuwon':     ['Hakeem',   'HOU', { ppg: [26, 28],   rpg: [11.5, 12.5], apg: [3, 4],     spg: [1.6, 2.0], bpg: [3.7, 4.2], wins: [56, 59] }],
  'Stephen Curry':       ['Curry',    'GSW', { ppg: [28, 30.5], rpg: [5, 5.5],     apg: [6.5, 7],   spg: [1.7, 2.1], bpg: [0.2, 0.4], wins: [65, 73] }],
  'Kevin Durant':        ['Durant',   'OKC', { ppg: [28, 32],   rpg: [7.4, 8],     apg: [3.5, 5.5], spg: [1.3, 1.4], bpg: [0.7, 1.2], wins: [55, 60] }],
  'Kobe Bryant':         ['Kobe',     'LAL', { ppg: [28.3, 35.4], rpg: [5.3, 6.3], apg: [4.5, 5.4], spg: [1.4, 1.8], bpg: [0.4, 0.5], wins: [45, 57] }],
  'Tim Duncan':          ['Duncan',   'SAS', { ppg: [23.3, 25.5], rpg: [12.7, 12.9], apg: [3.7, 3.9], spg: [0.7, 0.8], bpg: [2.5, 2.9], wins: [58, 60] }],
  'Giannis Antetokounmpo': ['Giannis', 'MIL', { ppg: [27.7, 29.5], rpg: [12.5, 13.6], apg: [5.6, 5.9], spg: [1.0, 1.3], bpg: [1.0, 1.5], wins: [58, 63] }],
  'Nikola Jokic':        ['Jokic',    'DEN', { ppg: [26.4, 29.6], rpg: [10.8, 13.8], apg: [7.9, 10.2], spg: [1.3, 1.8], bpg: [0.7, 0.9], wins: [47, 57] }],
  'James Harden':        ['Harden',   'HOU', { ppg: [30.4, 36.1], rpg: [5.4, 6.6], apg: [7.5, 8.8], spg: [1.8, 2.0], bpg: [0.7, 0.7], wins: [53, 65] }],
  'Bill Russell':        ['Russell',  'BOS', { ppg: [14, 18],   rpg: [22, 24],     apg: [4, 5],     spg: [1.6, 2.0], bpg: [3.4, 4.3], wins: [55, 62] }],
  'David Robinson':      ['Robinson', 'SAS', { ppg: [23, 29],   rpg: [10.5, 12],   apg: [2.5, 3.5], spg: [1.7, 1.9], bpg: [3.8, 4.5], wins: [55, 62] }],
  'Dikembe Mutombo':     ['Mutombo',  'DEN', { ppg: [11, 14],   rpg: [12, 14],     apg: [1, 1.5],   spg: [0.5, 0.7], bpg: [3.0, 3.9], wins: [44, 56] }],
  'Gary Payton':         ['Payton',   'SEA', { ppg: [19, 24],   rpg: [4, 4.5],     apg: [6.5, 9],   spg: [2.2, 2.9], bpg: [0.2, 0.4], wins: [57, 64] }],
  'Ben Wallace':         ['Wallace',  'DET', { ppg: [6, 10],    rpg: [12, 15],     apg: [1.5, 2],   spg: [1.2, 1.8], bpg: [3.0, 3.5], wins: [50, 64] }],
}
// who's in each race
const MVP_NOW = ['Shai Gilgeous-Alexander', 'Nikola Jokic', 'Luka Doncic', 'Giannis Antetokounmpo', 'Victor Wembanyama', 'Cade Cunningham', 'Donovan Mitchell', 'Jalen Brunson', 'Anthony Edwards', 'Tyrese Maxey']
const MVP_ALL = ['Michael Jordan', 'LeBron James', 'Wilt Chamberlain', 'Kareem Abdul-Jabbar', 'Magic Johnson', 'Larry Bird', 'Oscar Robertson', "Shaquille O'Neal", 'Hakeem Olajuwon', 'Stephen Curry', 'Kevin Durant', 'Kobe Bryant', 'Tim Duncan', 'Giannis Antetokounmpo', 'Nikola Jokic', 'James Harden']
const DPOY_NOW = ['Victor Wembanyama', 'Chet Holmgren', 'Evan Mobley', 'Jaren Jackson Jr.', 'Rudy Gobert', 'Dyson Daniels', 'Amen Thompson', 'Bam Adebayo']
const DPOY_ALL = ['Hakeem Olajuwon', 'Bill Russell', 'David Robinson', 'Dikembe Mutombo', 'Gary Payton', 'Ben Wallace']

const AT_STORY = 0.5
const winTerm = w => 0.3 * (Math.min(w, 66) - 41)
// (boards count to 14 a night: past that, the 1960s centres' 24 a game ran away with every race)
export const mvpCase  = s => s.ppg + 0.5 * Math.min(s.rpg, 14) + 0.7 * s.apg + winTerm(s.wins) - (s.out ? 4 : 0)
export const dpoyCase = s => 2.4 * s.bpg + 2.6 * s.spg + 0.2 * Math.min(s.rpg, 14) + 0.12 * (Math.min(s.wins, 66) - 41) - (s.out ? 2 : 0)

const seasonKey = (result, allTime) => { const { ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0, wins = 0, team } = result ?? {}; return `${team?.short ?? ''}|${wins}|${ppg}|${rpg}|${apg}|${spg}|${bpg}|${allTime ? 'a' : 'c'}` }

// The league's lines for a season: { [name]: { name, short, team, ppg, rpg, apg, spg, bpg, wins } }, each drawn once,
// seeded from the season. A contender on the build's team shares its record.
export function bucketLeagueLines(result, { allTime = false } = {}) {
  const rand = seededRand(`lines|${seasonKey(result, allTime)}`)
  const rb = ([lo, hi]) => +(lo + rand() * (hi - lo)).toFixed(1)
  const wn = r => (r[0] === r[1] ? r[0] : Math.round(r[0] + rand() * (r[1] - r[0])))
  const lines = {}
  for (const [name, [short, team, g]] of Object.entries(allTime ? LINES_ALL : LINES_NOW)) {
    lines[name] = { name, short, team, ppg: rb(g.ppg), rpg: rb(g.rpg), apg: rb(g.apg), spg: rb(g.spg), bpg: rb(g.bpg), wins: team === result?.team?.short ? (result?.wins ?? 0) : wn(g.wins) }
  }
  return lines
}

// result: a basketball season (runBucketSimulation's). Returns { mvp, dpoy, mvpPlace, dpoyPlace, mvpRace, dpoyRace, lines }:
// the winners as { name, short, team, ppg, rpg, apg, spg, bpg, isPlayer }, the build's finish (1 = won; null outside the
// top five), each full race, best first, and the league's lines (bucketLeagueLines: the League Leaders list reads these).
export function bucketSeasonAwards(result, { allTime = false, name = 'Guest' } = {}) {
  const { ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0, wins = 0, team } = result ?? {}
  const lines = bucketLeagueLines(result, { allTime })
  const rand = seededRand(seasonKey(result, allTime))
  const me = { name, short: name, team: team?.short, ppg, rpg, apg, spg, bpg, wins, out: !result?.madePlayoffs, isPlayer: true }

  // (a contender's case also carries what the line doesn't: the story of his season, the voters' fatigue, his games
  // missed: up to 2 either way. The build is judged on his line and his record alone. All-Time: each legend's line is a
  // season that won the vote, so his story leans his way, AT_STORY more: 2.5 for him, 1.5 against)
  const story = c => (c.isPlayer ? 0 : (rand() - 0.5) * 4)
  const mvpRace = [...(allTime ? MVP_ALL : MVP_NOW).map(n => ({ ...lines[n] })), me]
    .map(c => ({ ...c, score: mvpCase(c) + story(c) + (allTime && !c.isPlayer ? AT_STORY : 0) })).sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : 1))
  const dpoyRace = [...(allTime ? DPOY_ALL : DPOY_NOW).map(n => ({ ...lines[n] })), me]
    .map(c => ({ ...c, score: dpoyCase(c) + story(c) * 0.6 })).sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : 1))

  // (his finish only in the top five, the names a vote is reported by: last of nine read as a finish, not as no votes)
  const at = race => { const i = race.findIndex(c => c.isPlayer); return i >= 0 && i < 5 ? i + 1 : null }
  return { mvp: mvpRace[0], dpoy: dpoyRace[0], mvpPlace: at(mvpRace), dpoyPlace: at(dpoyRace), mvpRace, dpoyRace, lines }
}
