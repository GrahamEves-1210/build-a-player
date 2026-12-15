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

// [name, short, team, ppg, rpg, apg, wins] as [lo, hi] ranges: the kind of season that wins or nearly wins it
const MVP_NOW = [
  ['Shai Gilgeous-Alexander', 'SGA',        'OKC', [30, 33],   [4.5, 5.5], [6, 7],     [58, 66]],
  ['Nikola Jokic',            'Jokic',      'DEN', [26, 29.5], [11, 13],   [9, 10.5],  [48, 57]],
  ['Luka Doncic',             'Luka',       'LAL', [28, 33],   [8, 9.5],   [8, 9.5],   [47, 55]],
  ['Giannis Antetokounmpo',   'Giannis',    'MIA', [28, 31],   [10.5, 12], [5.5, 6.5], [45, 53]],
  ['Victor Wembanyama',       'Wemby',      'SAS', [24, 28],   [10, 12.5], [3, 4.5],   [50, 60]],
  ['Cade Cunningham',         'Cunningham', 'DET', [25, 28],   [5.5, 7],   [9, 10],    [52, 60]],
  ['Donovan Mitchell',        'Mitchell',   'CLE', [26, 29],   [4.5, 5],   [5, 6],     [52, 62]],
  ['Jalen Brunson',           'Brunson',    'NYK', [26, 29],   [3, 3.5],   [6.5, 7.5], [50, 56]],
  ['Anthony Edwards',         'Edwards',    'MIN', [26, 29],   [5.5, 6.5], [4, 5],     [47, 54]],
  ['Tyrese Maxey',            'Maxey',      'PHI', [28, 31],   [4, 5],     [6.5, 7.5], [42, 50]],
]
// legends in the seasons they won it (or should have)
const MVP_ALL = [
  ['Michael Jordan',      'Jordan',  'CHI', [30, 35],   [5.5, 7],   [5.5, 8],   [55, 72]],
  ['LeBron James',        'LeBron',  'MIA', [26.5, 30], [7, 8.5],   [7, 8],     [58, 66]],
  ['Wilt Chamberlain',    'Wilt',    'PHI', [24, 34],   [22, 25],   [5, 8],     [55, 68]],
  ['Kareem Abdul-Jabbar', 'Kareem',  'LAL', [28, 35],   [14, 17],   [3, 5],     [60, 69]],
  ['Magic Johnson',       'Magic',   'LAL', [20, 24],   [6, 8],     [11, 12.5], [62, 65]],
  ['Larry Bird',          'Bird',    'BOS', [24, 30],   [9, 11],    [6.5, 7.6], [62, 67]],
  ['Oscar Robertson',     'Oscar',   'MIL', [29, 31],   [9.5, 11],  [10, 11],   [55, 60]],
  ["Shaquille O'Neal",    'Shaq',    'LAL', [28, 30],   [13, 14],   [3.5, 4],   [62, 67]],
  ['Hakeem Olajuwon',     'Hakeem',  'HOU', [26, 28],   [11.5, 12.5], [3, 4],   [56, 59]],
  ['Stephen Curry',       'Curry',   'GSW', [28, 30.5], [5, 5.5],   [6.5, 7],   [65, 73]],
]
// [name, short, team, spg, bpg, rpg, wins]
const DPOY_NOW = [
  ['Victor Wembanyama', 'Wembanyama', 'SAS', [1.0, 1.3], [2.9, 3.7], [10.5, 12.5], [50, 60]],
  ['Chet Holmgren',     'Holmgren',   'OKC', [0.6, 0.9], [2.0, 2.6], [8, 9],      [58, 66]],
  ['Evan Mobley',       'Mobley',     'CLE', [0.8, 1.0], [1.5, 2.0], [9, 10],     [52, 62]],
  ['Jaren Jackson Jr.', 'Jackson',    'UTA', [1.1, 1.5], [2.2, 3.0], [5.5, 6.5],  [28, 38]],
  ['Rudy Gobert',       'Gobert',     'MIN', [0.6, 0.9], [1.6, 2.1], [10.5, 12],  [47, 54]],
  ['Dyson Daniels',     'Daniels',    'ATL', [2.4, 3.0], [0.6, 0.8], [5.5, 6],    [40, 48]],
  ['Amen Thompson',     'A. Thompson','HOU', [1.4, 1.8], [1.2, 1.5], [7.5, 8.5],  [50, 56]],
  ['Bam Adebayo',       'Adebayo',    'MIA', [1.1, 1.3], [0.8, 1.0], [9.5, 10.5], [45, 53]],
]
const DPOY_ALL = [
  ['Hakeem Olajuwon', 'Hakeem',   'HOU', [1.6, 2.0], [3.7, 4.2], [11.5, 14], [52, 59]],
  ['Bill Russell',    'Russell',  'BOS', [1.6, 2.0], [3.4, 4.3], [22, 24],   [55, 62]],
  ['David Robinson',  'Robinson', 'SAS', [1.7, 1.9], [3.8, 4.5], [10.5, 12], [55, 62]],
  ['Dikembe Mutombo', 'Mutombo',  'DEN', [0.5, 0.7], [3.0, 3.9], [12, 14],   [44, 56]],
  ['Gary Payton',     'Payton',   'SEA', [2.2, 2.9], [0.2, 0.4], [4, 4.5],   [57, 64]],
  ['Ben Wallace',     'Wallace',  'DET', [1.2, 1.8], [3.0, 3.5], [12, 15],   [50, 64]],
]

const winTerm = w => 0.3 * (Math.min(w, 66) - 41)
// (boards count to 14 a night: past that, the 1960s centres' 24 a game ran away with every race)
export const mvpCase  = s => s.ppg + 0.5 * Math.min(s.rpg, 14) + 0.7 * s.apg + winTerm(s.wins) - (s.out ? 4 : 0)
export const dpoyCase = s => 2.4 * s.bpg + 2.6 * s.spg + 0.2 * Math.min(s.rpg, 14) + 0.12 * (Math.min(s.wins, 66) - 41) - (s.out ? 2 : 0)

// result: a basketball season (runBucketSimulation's). Returns { mvp, dpoy, mvpPlace, dpoyPlace, mvpRace, dpoyRace }:
// the winners as { name, short, team, ppg, rpg, apg, spg, bpg, isPlayer }, the build's finish (1 = won; null outside the
// top five), and each full race, best first.
export function bucketSeasonAwards(result, { allTime = false, name = 'Guest' } = {}) {
  const { ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0, wins = 0, team } = result ?? {}
  const rand = seededRand(`${team?.short ?? ''}|${wins}|${ppg}|${rpg}|${apg}|${spg}|${bpg}|${allTime ? 'a' : 'c'}`)
  const rb = ([lo, hi]) => +(lo + rand() * (hi - lo)).toFixed(1)
  const wn = r => (r[0] === r[1] ? r[0] : Math.round(r[0] + rand() * (r[1] - r[0])))
  // a contender on his team shares its record
  const winsOf = (t, r) => (t === team?.short ? wins : wn(r))
  const me = { name, short: name, team: team?.short, ppg, rpg, apg, spg, bpg, wins, out: !result?.madePlayoffs, isPlayer: true }

  // (a contender's case also carries what the line doesn't: the story of his season, the voters' fatigue, his games
  // missed: up to 2 either way. The build is judged on his line and his record alone)
  const story = c => (c.isPlayer ? 0 : (rand() - 0.5) * 4)
  const mvpRace = [...(allTime ? MVP_ALL : MVP_NOW).map(([n, s, t, p, r, a, w]) => ({ name: n, short: s, team: t, ppg: rb(p), rpg: rb(r), apg: rb(a), wins: winsOf(t, w) })), me]
    .map(c => ({ ...c, score: mvpCase(c) + story(c) })).sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : 1))
  const dpoyRace = [...(allTime ? DPOY_ALL : DPOY_NOW).map(([n, s, t, st, bk, r, w]) => ({ name: n, short: s, team: t, spg: rb(st), bpg: rb(bk), rpg: rb(r), wins: winsOf(t, w) })), me]
    .map(c => ({ ...c, score: dpoyCase(c) + story(c) * 0.6 })).sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : 1))

  // (his finish only in the top five, the names a vote is reported by: last of nine read as a finish, not as no votes)
  const at = race => { const i = race.findIndex(c => c.isPlayer); return i >= 0 && i < 5 ? i + 1 : null }
  return { mvp: mvpRace[0], dpoy: dpoyRace[0], mvpPlace: at(mvpRace), dpoyPlace: at(dpoyRace), mvpRace, dpoyRace }
}
