// What a season can say about itself: the
// milestones and real records a stat line can hit, league leaders to measure
// against, and the headlines a season writes. Pure data + small helpers; the
// director (seasonDirector.js) wires them to a running season.

import { seeded } from './rng'

// ── Records (real single-season marks) ───────────────────────────────────────
export const RECORDS = {
  nfl: {
    // NFL single-season records. Counting stats are checked as the season plays
    // (the moment you pass one, it's called); rates (completion %, rating) at the end.
    // `get` reads a stat the season doesn't keep on its own (yards from scrimmage…).
    qb: [
      { id: 'passyds', label: 'Passing yards', stat: 'seasonPassYds', season: s => s.passYds, value: 5477, holder: 'Peyton Manning, 2013' },
      { id: 'passtd',  label: 'Passing TDs',   stat: 'seasonTDs',     season: s => s.tds, value: 55,   holder: 'Peyton Manning, 2013' },
      { id: 'qbrush',  label: 'Rushing yards by a QB', stat: 'seasonRushYds', season: s => s.rushYds, value: 1206, holder: 'Lamar Jackson, 2019' },
      { id: 'qbrushtd', label: 'Rushing TDs by a QB',  stat: 'seasonRushTDs', season: s => s.rushTDs, value: 15, holder: 'Jalen Hurts & Josh Allen, 2023', end: true },
      { id: 'comppct', label: 'Completion percentage', stat: 'seasonCompPct', season: s => s.compPct, value: 74.4, holder: 'Drew Brees, 2018', end: true, pct: true },
      { id: 'rating',  label: 'Passer rating',         stat: 'seasonRating',  season: s => s.rating, value: 122.5, holder: 'Aaron Rodgers, 2011', end: true },
      // (a rookie's marks: his first season only, booked when it ends (`book`: lib/career.js bookSeason), never called live)
      { id: 'r-passyds', label: 'Passing yards by a rookie', season: (s, i) => (i === 0 ? s.passYds : 0), book: true, end: true, value: 4374, holder: 'Andrew Luck, 2012' },
      { id: 'r-passtd',  label: 'TD passes by a rookie',     season: (s, i) => (i === 0 ? s.tds : 0), book: true, end: true, value: 31, holder: 'Justin Herbert, 2020' },
      { id: 'g-passyds', label: 'Passing yards in a game', game: 'passYds', value: 554, holder: 'Norm Van Brocklin, 1951' },
      { id: 'g-passtd',  label: 'TD passes in a game',     game: 'tds',     value: 7,   holder: 'eight players' },
      // (career marks: `career` reads the career's totals when a season is booked, `live` the season's running totals, so the
      // season director can call it the week he passes it: lib/career.js careerMarksFor)
      { id: 'c-passyds', label: 'Career passing yards', career: t => t.stats?.passYds, live: t => t.seasonPassYds, value: 89214, holder: 'Tom Brady, 2000-2022', end: true },
      { id: 'c-passtd',  label: 'Career passing TDs',   career: t => t.stats?.tds,     live: t => t.seasonTDs,     value: 649,   holder: 'Tom Brady, 2000-2022', end: true },
      // (the resume's marks: `career` reads the totals, and the booked seasons beside them when it needs them)
      { id: 'c-qbwins',  label: 'Career wins by a starting QB', career: t => t.wins, value: 251, holder: 'Tom Brady, 2000-2022', end: true },
      { id: 'c-qbpb',    label: 'Career Pro Bowls by a QB',     career: t => t.proBowls, value: 15, holder: 'Tom Brady, 2000-2022', end: true },
      { id: 'c-mvps',    label: 'Career MVP awards',            career: t => t.awards, value: 5, holder: 'Peyton Manning, 1998-2015', end: true },
      { id: 'c-rings',   label: 'Career Super Bowl titles',     career: t => t.rings, value: 7, holder: 'Tom Brady, 2000-2022', end: true },
    ],
    rb: [
      { id: 'rushyds', label: 'Rushing yards', stat: 'seasonRushYds', season: s => s.rushYds, value: 2105, holder: 'Eric Dickerson, 1984' },
      { id: 'rushtd',  label: 'Rushing TDs',   stat: 'seasonRushTDs', value: 28,   holder: 'LaDainian Tomlinson, 2006' },
      { id: 'scrim',   label: 'Yards from scrimmage', get: t => (t.seasonRushYds ?? 0) + (t.seasonRecYds ?? 0), season: s => (s.rushYds ?? 0) + (s.recYds ?? 0), value: 2509, holder: 'Chris Johnson, 2009' },
      { id: 'tottd',   label: 'Total touchdowns',     get: t => (t.seasonRushTDs ?? 0) + (t.seasonRecTDs ?? 0), season: s => s.tds, value: 31, holder: 'LaDainian Tomlinson, 2006' },
      { id: 'r-rushyds', label: 'Rushing yards by a rookie', season: (s, i) => (i === 0 ? s.rushYds : 0), book: true, end: true, value: 1808, holder: 'Eric Dickerson, 1983' },
      { id: 'rbrec',   label: 'Receptions by a RB',   stat: 'seasonRecs', value: 116, holder: 'Christian McCaffrey, 2019' },
      { id: 'g-rush',  label: 'Rushing yards in a game', game: 'rushYds', value: 296, holder: 'Adrian Peterson, 2007' },
      { id: 'c-rushyds', label: 'Career rushing yards', career: t => t.stats?.rushYds, live: t => t.seasonRushYds, value: 18355, holder: 'Emmitt Smith, 1990-2004', end: true },
      { id: 'c-rbtd',    label: 'Career touchdowns by a running back', career: t => t.stats?.tds, live: t => (t.seasonRushTDs ?? 0) + (t.seasonRecTDs ?? 0), value: 175, holder: 'Emmitt Smith, 1990-2004', end: true },
      { id: 'c-rbscrim', label: 'Career yards from scrimmage by a running back', career: t => (t.stats?.rushYds ?? 0) + (t.stats?.recYds ?? 0), live: t => (t.seasonRushYds ?? 0) + (t.seasonRecYds ?? 0), value: 21579, holder: 'Emmitt Smith, 1990-2004', end: true },
      { id: 'c-1000r',   label: 'Career 1,000-yard rushing seasons', career: (t, Ss) => (Ss ?? []).filter(s => (s.stats?.rushYds ?? 0) >= 1000).length, value: 11, holder: 'Emmitt Smith, 1990-2004', end: true },
    ],
    wr: [
      { id: 'recyds', label: 'Receiving yards', stat: 'seasonRecYds', season: s => s.recYds, value: 1964, holder: 'Calvin Johnson, 2012' },
      { id: 'rectd',  label: 'Receiving TDs',   stat: 'seasonRecTDs', season: s => s.tds, value: 23,   holder: 'Randy Moss, 2007' },
      { id: 'recs',   label: 'Receptions',      stat: 'seasonRecs',   season: s => s.recs, value: 149,  holder: 'Michael Thomas, 2019' },
      { id: 'r-recyds', label: 'Receiving yards by a rookie', season: (s, i) => (i === 0 ? s.recYds : 0), book: true, end: true, value: 1486, holder: 'Puka Nacua, 2023' },
      { id: 'r-recs',   label: 'Receptions by a rookie',      season: (s, i) => (i === 0 ? s.recs : 0), book: true, end: true, value: 105, holder: 'Puka Nacua, 2023' },
      { id: 'r-rectd',  label: 'Receiving TDs by a rookie',   season: (s, i) => (i === 0 ? s.tds : 0), book: true, end: true, value: 17, holder: 'Randy Moss, 1998' },
      { id: 'g-rec',  label: 'Receiving yards in a game', game: 'recYds', value: 336, holder: 'Flipper Anderson, 1989' },
      { id: 'c-recyds', label: 'Career receiving yards', career: t => t.stats?.recYds, live: t => t.seasonRecYds, value: 22895, holder: 'Jerry Rice, 1985-2004', end: true },
      { id: 'c-rectd',  label: 'Career receiving TDs',   career: t => t.stats?.tds,    live: t => t.seasonRecTDs, value: 197,   holder: 'Jerry Rice, 1985-2004', end: true },
      { id: 'c-recs',   label: 'Career receptions',      career: t => t.stats?.recs,   live: t => t.seasonRecs,   value: 1549,  holder: 'Jerry Rice, 1985-2004', end: true },
      { id: 'c-1000w',  label: 'Career 1,000-yard receiving seasons', career: (t, Ss) => (Ss ?? []).filter(s => (s.stats?.recYds ?? 0) >= 1000).length, value: 14, holder: 'Jerry Rice, 1985-2004', end: true },
      { id: 'c-wrpb',   label: 'Career Pro Bowls by a WR',           career: t => t.proBowls, value: 13, holder: 'Jerry Rice, 1985-2004', end: true },
      { id: 'c-wrap',   label: 'Career first-team All-Pros by a WR', career: t => t.allPros, value: 10, holder: 'Jerry Rice, 1985-2004', end: true },
    ],
    te: [
      { id: 'recyds', label: 'Receiving yards by a TE', stat: 'seasonRecYds', season: s => s.recYds, value: 1416, holder: 'Travis Kelce, 2020' },
      { id: 'rectd',  label: 'Receiving TDs by a TE',   stat: 'seasonRecTDs', season: s => s.tds, value: 18,   holder: 'Rob Gronkowski, 2011' },
      { id: 'terec',  label: 'Receptions by a TE',      stat: 'seasonRecs',   season: s => s.recs, value: 116,  holder: 'Zach Ertz, 2018' },
      { id: 'r-terec', label: 'Receptions by a rookie TE',      season: (s, i) => (i === 0 ? s.recs : 0), book: true, end: true, value: 112, holder: 'Brock Bowers, 2024' },
      { id: 'r-teyds', label: 'Receiving yards by a rookie TE', season: (s, i) => (i === 0 ? s.recYds : 0), book: true, end: true, value: 1194, holder: 'Brock Bowers, 2024' },
      { id: 'c-teyds', label: 'Career receiving yards by a TE', career: t => t.stats?.recYds, live: t => t.seasonRecYds, value: 15127, holder: 'Tony Gonzalez, 1997-2013', end: true },
      { id: 'c-tetd',  label: 'Career receiving TDs by a TE',   career: t => t.stats?.tds,    live: t => t.seasonRecTDs, value: 116,   holder: 'Antonio Gates, 2003-2018', end: true },
      { id: 'c-terec', label: 'Career receptions by a TE',      career: t => t.stats?.recs,   live: t => t.seasonRecs,   value: 1325,  holder: 'Tony Gonzalez, 1997-2013', end: true },
      { id: 'c-te1000', label: 'Career 1,000-yard seasons by a TE', career: (t, Ss) => (Ss ?? []).filter(s => (s.stats?.recYds ?? 0) >= 1000).length, value: 7, holder: 'Travis Kelce, 2016-2022', end: true },
      { id: 'c-tepb',   label: 'Career Pro Bowls by a TE',          career: t => t.proBowls, value: 14, holder: 'Tony Gonzalez, 1997-2013', end: true },
    ],
    // (`season` reads a booked season's line, for the Career's record book; `spot` keeps a mark to the men who play
    // that spot, recSpot below: a safety chases the safeties' mark as well as the league's, a corner the corners')
    db: [
      { id: 'ints', label: 'Interceptions', stat: 'seasonINTs', season: s => s.ints, value: 14, holder: 'Dick "Night Train" Lane, 1952' },
      // (no safety has had more than 12 in a season: Krause as a rookie, Reinfeldt leading the league)
      { id: 's-ints', spot: 's', label: 'Interceptions by a safety', stat: 'seasonINTs', season: s => s.ints, value: 12, holder: 'Paul Krause, 1964 & Mike Reinfeldt, 1979' },
      { id: 'pick6', label: 'Pick-sixes',   stat: 'seasonPickSixes', season: s => s.pickSixes, value: 4, holder: 'Ken Houston, Jim Kearney & Eric Allen' },
      // (the game's PD is the breakups, picks apart: Revis's 31 is the mark it chases)
      { id: 'pd', label: 'Passes defended', stat: 'seasonPBUs', season: s => s.pbus, value: 31, holder: 'Darrelle Revis, 2009' },
      { id: 'g-ints', label: 'INTs in a game', game: 'ints', value: 4, holder: 'many' },
      { id: 'c-ints',  label: 'Career interceptions', career: t => t.stats?.ints,      live: t => t.seasonINTs,      value: 81, holder: 'Paul Krause, 1964-1979', end: true },
      // (Rod Woodson's 71 take in his years at safety: Lane's 68 are the most by a man who only played corner)
      { id: 'c-cbints', spot: 'cb', label: 'Career interceptions by a cornerback', career: t => t.stats?.ints, live: t => t.seasonINTs, value: 68, holder: 'Dick "Night Train" Lane, 1952-1965', end: true },
      { id: 'c-pick6', label: 'Career pick-sixes',    career: t => t.stats?.pickSixes, live: t => t.seasonPickSixes, value: 12, holder: 'Rod Woodson, 1987-2003', end: true },
    ],
    // Sacks official since 1982 (Al Baker's 23 in 1978 is unofficial). TFL since 1999,
    // forced fumbles unofficial but tracked since 1978.
    dl: [
      // (the league's marks are an edge rusher's: Garrett's 23 and Bruce Smith's 200; a tackle has his own beside them)
      { id: 'sacks', label: 'Sacks', stat: 'seasonSacks', season: s => s.sacks, value: 23, holder: 'Myles Garrett, 2025' },
      { id: 'dtsacks', spot: 'dt', label: 'Sacks by a defensive tackle', stat: 'seasonSacks', season: s => s.sacks, value: 20.5, holder: 'Aaron Donald, 2018' },
      { id: 'tfl',   label: 'Tackles for loss', stat: 'seasonTFL', season: s => s.tfl, value: 39, holder: 'J.J. Watt, 2012' },
      { id: 'ff',    label: 'Forced fumbles',   stat: 'seasonFF',  season: s => s.ff, value: 10, holder: 'Osi Umenyiora, 2010 & Charles Tillman, 2012' },
      { id: 'g-sacks', label: 'Sacks in a game', game: 'sacks', value: 7, holder: 'Derrick Thomas, 1990' },
      { id: 'c-sacks', label: 'Career sacks', career: t => t.stats?.sacks, live: t => t.seasonSacks, value: 200, holder: 'Bruce Smith, 1985-2003', end: true },
      { id: 'c-dtsacks', spot: 'dt', label: 'Career sacks by a defensive tackle', career: t => t.stats?.sacks, live: t => t.seasonSacks, value: 137.5, holder: 'John Randle, 1990-2003', end: true },
    ],
    // (tackles aren't an official NFL statistic: the season mark is the most on record since teams began keeping
    // combined tackles in 1987, the career mark Pro Football Reference's count)
    lb: [
      { id: 'lbtkl', label: 'Tackles', stat: 'seasonTackles', season: s => s.tackles, value: 214, holder: 'Hardy Nickerson, 1993' },
      { id: 'c-lbtkl', label: 'Career tackles', career: t => t.stats?.tackles, live: t => t.seasonTackles, value: 2059, holder: 'Ray Lewis, 1996-2012', end: true },
      { id: 'c-lbint', label: 'Career interceptions by a linebacker', career: t => t.stats?.ints, live: t => t.seasonINTs, value: 37, holder: 'Don Shinnick, 1957-1969', end: true },
    ],
    // A lineman's marks are a career's: nobody keeps an official count of a season's sacks allowed or
    // pancakes (and a sackless year can be matched, never beaten). `career` reads the career totals
    // (lib/career.js bookSeason: the season he passes it); the season director skips these.
    ol: [
      { id: 'olpb', label: 'Pro Bowls by an offensive lineman', career: t => t.proBowls, value: 14, holder: 'Bruce Matthews, 1983-2001', end: true },
      { id: 'olap', label: 'First-team All-Pros by an offensive lineman', career: t => t.allPros, value: 10, holder: 'Jim Otto, 1960-69', end: true },
      { id: 'olgs', label: 'Starts by an offensive lineman', career: t => t.stats?.starts, value: 293, holder: 'Bruce Matthews, 1983-2001', end: true },
    ],
    // A kicker's single-season marks (the percentage can be matched at 100, never beaten, so it isn't one), and the
    // two a single game can break. The 2025 holders are from ESPN's season tables.
    k: [
      { id: 'kfg',  label: 'Field goals', stat: 'seasonFGM', value: 44, holder: "David Akers, 2011 & Ka'imi Fairbairn, 2025" },
      { id: 'kpts', label: 'Points by a kicker', stat: 'seasonPoints', value: 166, holder: 'David Akers, 2011' },
      { id: 'k50',  label: 'Field goals from 50 or longer', stat: 'season50M', value: 14, holder: 'Brandon Aubrey, 2024', end: true },
      { id: 'g-kfg',  label: 'Field goals in a game', game: 'fgm', value: 8, holder: 'Rob Bironas, 2007' },
      { id: 'g-klong', label: 'Longest field goal', game: 'long', value: 68, holder: 'Cam Little, 2025' },
    ],
    team: [{ id: 'wins', label: 'Perfect regular season', statFn: r => r.losses === 0 && r.wins >= 17, holder: '2007 Patriots (16-0)' }],
  },
  bucket: {
    guard: [
      { id: 'ppg', label: 'Points per game', stat: 'ppg', value: 50.4, holder: 'Wilt Chamberlain, 1962' },
      { id: 'apg', label: 'Assists per game', stat: 'apg', value: 14.5, holder: 'John Stockton, 1990' },
      { id: 'g-pts', label: 'Points in a game', game: 'pts', value: 100, holder: 'Wilt Chamberlain, 1962' },
    ],
    big: [
      { id: 'ppg', label: 'Points per game', stat: 'ppg', value: 50.4, holder: 'Wilt Chamberlain, 1962' },
      { id: 'rpg', label: 'Rebounds per game', stat: 'rpg', value: 27.2, holder: 'Wilt Chamberlain, 1961' },
      { id: 'g-pts', label: 'Points in a game', game: 'pts', value: 100, holder: 'Wilt Chamberlain, 1962' },
    ],
    team: [{ id: 'wins', label: 'Most wins in a season', statFn: r => r.wins >= 74, holder: '2016 Warriors (73-9)' }],
  },
}

// A defender's spot for the record book, from his build's Size chip (the same chip the depth chart reads): a lineman
// an edge or a tackle, a DB a corner or a safety. Other positions have no spot marks.
export const recSpot = (pos, build) => (pos === 'dl' ? (build?.size?.subpos === 'dt' ? 'dt' : 'edge') : pos === 'db' ? (build?.size?.subpos === 's' ? 's' : 'cb') : null)
// the marks a man at this position and spot chases: the league's, and his spot's own
export const recordsFor = (sport, pos, spot = null) => (RECORDS[sport]?.[pos] ?? []).filter(x => !x.spot || x.spot === spot)

// ── Milestones (fire once as the season reveals) ─────────────────────────────
// ctx: { games (revealed so far), totals, wins, losses, streak, last }
const sumOf = (games, k) => games.reduce((s, g) => s + (g[k] ?? 0), 0)
const steps = (id, label, k, marks, unit) => marks.map(m => ({ id: `${id}-${m}`, label: label.replace('{n}', m.toLocaleString()), test: c => sumOf(c.games, k) >= m, big: m >= marks[marks.length - 2], unit }))
export const MILESTONES = {
  nfl: {
    common: [
      { id: 'streak-4', label: '4 straight wins', test: c => c.streak >= 4 },
      { id: 'streak-7', label: 'Seven straight', test: c => c.streak >= 7, big: true },
      { id: 'start-5-0', label: '5-0 start', test: c => c.games.length === 5 && c.wins === 5, big: true },
      { id: 'wins-10', label: '10 wins', test: c => c.wins >= 10 },
      { id: 'wins-13', label: '13 wins', test: c => c.wins >= 13, big: true },
      { id: 'unbeaten-8', label: 'Unbeaten at the halfway mark', test: c => c.games.length >= 8 && c.losses === 0, big: true },
    ],
    qb: [...steps('yds', '{n} passing yards', 'passYds', [1000, 2000, 3000, 4000, 5000]), ...steps('td', '{n} TD passes', 'tds', [10, 20, 30, 40, 50]),
      { id: 'g-300', label: '300-yard game', test: c => c.last?.passYds >= 300 }, { id: 'g-400', label: '400-yard game', test: c => c.last?.passYds >= 400, big: true }, { id: 'g-5td', label: 'Five TD passes in a game', test: c => c.last?.tds >= 5, big: true }],
    rb: [...steps('rush', '{n} rushing yards', 'rushYds', [500, 1000, 1500, 2000]), ...steps('td', '{n} rushing TDs', 'rushTDs', [5, 10, 15, 20]),
      { id: 'g-100', label: '100-yard game', test: c => c.last?.rushYds >= 100 }, { id: 'g-200', label: '200-yard game', test: c => c.last?.rushYds >= 200, big: true }],
    wr: [...steps('rec', '{n} receiving yards', 'recYds', [500, 1000, 1500]), ...steps('td', '{n} receiving TDs', 'recTDs', [5, 10, 15]),
      { id: 'g-150', label: '150-yard game', test: c => c.last?.recYds >= 150 }, { id: 'g-200', label: '200-yard game', test: c => c.last?.recYds >= 200, big: true }],
    te: [...steps('rec', '{n} receiving yards', 'recYds', [500, 1000, 1250]), ...steps('td', '{n} receiving TDs', 'recTDs', [5, 10, 15]),
      { id: 'g-120', label: '120-yard game', test: c => c.last?.recYds >= 120 }],
    db: [...steps('int', '{n} interceptions', 'ints', [3, 6, 9, 12]), ...steps('pbu', '{n} passes defended', 'pbus', [10, 15, 20]),
      { id: 'pick6', label: 'Pick-six', test: c => c.last?.pickSixes >= 1, big: true }, { id: 'g-2int', label: 'Two-INT game', test: c => c.last?.ints >= 2 }],
    dl: [...steps('sck', '{n} sacks', 'sacks', [5, 10, 15, 20]), ...steps('tfl', '{n} tackles for loss', 'tfl', [10, 20, 30]),
      { id: 'g-2sck', label: 'Two-sack game', test: c => c.last?.sacks >= 2 }, { id: 'g-3sck', label: 'Three-sack game', test: c => c.last?.sacks >= 3, big: true },
      { id: 'safety', label: 'Safety', test: c => c.last?.safeties >= 1, big: true }],
    lb: [...steps('tkl', '{n} tackles', 'tackles', [50, 100, 150]), ...steps('lbsck', '{n} sacks', 'sacks', [3, 6]), ...steps('lbint', '{n} interceptions', 'ints', [2, 4]),
      { id: 'g-12tkl', label: 'Twelve-tackle game', test: c => c.last?.tackles >= 12 }, { id: 'g-int', label: 'Interception', test: c => c.last?.ints >= 1 },
      { id: 'pick6', label: 'Pick-six', test: c => c.last?.pickSixes >= 1, big: true }],
    // (only the top of each ladder is a big one: 150 points, 40 field goals)
    k: [...steps('kpts', '{n} points', 'pts', [50, 100, 150]).map(m => ({ ...m, big: m.id === 'kpts-150' })), ...steps('kfg', '{n} field goals', 'fgm', [10, 20, 30, 40]).map(m => ({ ...m, big: m.id === 'kfg-40' })),
      { id: 'g-55', label: 'A 55-yarder', test: c => c.last?.long >= 55 && c.last?.long < 60, quiet: true }, { id: 'g-60', label: 'A 60-yard field goal', test: c => c.last?.long >= 60, big: true, quiet: true },
      { id: 'gw', label: 'Game-winning kick', test: c => c.last?.gw >= 1, big: true, quiet: true },   // (quiet: the game's own headline says it)
      { id: 'perfect-8', label: 'Perfect through eight games', test: c => c.games.length === 8 && sumOf(c.games, 'fga') >= 10 && sumOf(c.games, 'fga') === sumOf(c.games, 'fgm'), big: true }],
    ol: [...steps('pnk', '{n} pancakes', 'pancakes', [20, 40, 60]),
      { id: 'clean-3', label: 'Three straight clean sheets', test: c => c.games.length >= 3 && c.games.slice(-3).every(g => g.sacks === 0) }],
  },
  bucket: {
    common: [
      { id: 'streak-6', label: 'Six straight wins', test: c => c.streak >= 6 },
      { id: 'streak-12', label: 'Twelve straight', test: c => c.streak >= 12, big: true },
      { id: 'wins-50', label: '50 wins', test: c => c.wins >= 50 }, { id: 'wins-60', label: '60 wins', test: c => c.wins >= 60, big: true }, { id: 'wins-70', label: '70 wins', test: c => c.wins >= 70, big: true },
      { id: 'g-40', label: '40-point game', test: c => c.last?.pts >= 40 }, { id: 'g-50', label: '50-point game', test: c => c.last?.pts >= 50, big: true }, { id: 'g-60', label: '60-POINT GAME', test: c => c.last?.pts >= 60, big: true },
      { id: 'trip-dbl', label: 'Triple-double', test: c => c.last && c.last.pts >= 10 && c.last.reb >= 10 && c.last.ast >= 10, big: true },
      { id: 'pts-1000', label: '1,000 points', test: c => sumOf(c.games, 'pts') >= 1000 }, { id: 'pts-2000', label: '2,000 points', test: c => sumOf(c.games, 'pts') >= 2000, big: true },
    ],
    guard: [], big: [],
  },
}
// College Football (CFBSimPage, the director as 'cfb'): a 12-game season, six wins for a bowl, the same stat marks
MILESTONES.cfb = {
  common: [
    { id: 'streak-4', label: '4 straight wins', test: c => c.streak >= 4 },
    { id: 'streak-7', label: 'Seven straight', test: c => c.streak >= 7, big: true },
    { id: 'start-5-0', label: '5-0 start', test: c => c.games.length === 5 && c.wins === 5, big: true },
    { id: 'bowl-6', label: 'bowl eligibility', test: c => c.wins >= 6 },
    { id: 'wins-10', label: '10 wins', test: c => c.wins >= 10 },
    { id: 'unbeaten-6', label: 'Unbeaten at the halfway mark', test: c => c.games.length === 6 && c.losses === 0, big: true },
    { id: 'perfect', label: 'A perfect 12-0', test: c => c.games.length === 12 && c.losses === 0, big: true },
  ],
  qb: MILESTONES.nfl.qb, rb: MILESTONES.nfl.rb, wr: MILESTONES.nfl.wr, te: MILESTONES.nfl.te,
  // (a defender's college games carry football's keys for the director: CFBSimPage dirGame)
  dl: MILESTONES.nfl.dl, db: MILESTONES.nfl.db,
}

// ── League leaders (synthesised from the real pool around real-world scale) ─
const LEADER_STAT = {
  nfl: {
    qb: { key: 'seasonPassYds', label: 'PASS YDS', base: 3350, per: 330, noise: 240 },
    rb: { key: 'seasonRushYds', label: 'RUSH YDS', base: 880, per: 220, noise: 160 },
    wr: { key: 'seasonRecYds', label: 'REC YDS', base: 930, per: 210, noise: 150 },
    te: { key: 'seasonRecYds', label: 'REC YDS', base: 620, per: 160, noise: 120 },
    // Interceptions are played out as a season, not a rating plus a little noise (that put the same
    // two or three top-rated corners on top at 7-8 every year). Real leaders, 2015-2025: 8, 7, 8, 7, 6,
    // 10, 11, 6, 9, 9, 7 (Nelson, Hayward, Byard & Slay, Fuller/Howard/Kazee, Gilmore/White/Harris,
    // Xavien Howard, Trevon Diggs, four tied, DaRon Bland, Kerby Joseph, Kevin Byard: pro-football-reference
    // and Wikipedia's annual leaders list): only Howard and Byard led twice, and leaders often drop to
    // 3-5 the next year (Diggs 11 then 3). So every DB in the pool gets an expected total from his
    // ratings (`mu`: ~4-4.5 for the very best ball hawks, ~1.6 for an average starter), one season-long
    // luck factor (lognormal, mean 1, `sigma`, held under `luck`) and a Poisson draw; the most picks lead.
    // No one has had more than 11 since Lester Hayes' 13 in 1980, so the board stops at `max`.
    db: { key: 'seasonINTs', label: 'INT', season: true, mu: rt => Math.max(0.5, 1.6 + (rt - 6) * 0.7), sigma: 0.3, luck: 1.7, max: 12, int: true },
    // a good year leads the league at 15-19 and the sixth man has about 12. Rated on the pass rush
    // alone, and from inside it comes harder (a DT in the top ten is rare)
    dl: { key: 'seasonSacks', label: 'SACKS', base: 5.5, per: 2, noise: 3.5, int: true, unique: true, rate: p => { const a = p.attrs; const r = ((a.getOff ?? 5) * 1.2 + (a.bend ?? 5) + (a.finesseMoves ?? 5) + (a.powerMoves ?? 5) * 0.8 + (a.speed ?? 5) * 0.8) / 4.8; return p.subpos === 'dt' ? r - 1.5 : r } },
    // the tackle race: the leader has about 150-170; rated on the range, the tackling and the read
    // (2026-11-12: by place in the race, not straight off the rating. The ratings run high, so base + rating put 105 of the
    // 125 backers over 100 tackles; the league has about 40 a year. curve: the leader about 165, the tenth about 145, the
    // fortieth 100, backups well under)
    lb: { key: 'seasonTackles', label: 'TACKLES', curve: i => 165 * Math.exp(-i / 80), shuffle: 1.2, noise: 5, int: true, unique: true, rate: p => { const a = p.attrs; return ((a.range ?? 5) + (a.tackling ?? 5) + (a.playRecognition ?? 5) * 0.6) / 2.6 } },
    ol: { key: 'seasonPancakes', label: 'PANCAKES', base: 34, per: 7, noise: 6, int: true },
    // the scoring race among kickers: the leader has about 150-165 points, a middling starter about 115
    k: { key: 'seasonPoints', label: 'POINTS', base: 116, per: 8.5, noise: 11, int: true, unique: true },
  },
  bucket: {
    guard: { key: 'ppg', label: 'PPG', base: 21.5, per: 2.6, noise: 1.8, dec: 1 },
    big: { key: 'ppg', label: 'PPG', base: 20.5, per: 2.4, noise: 1.8, dec: 1 },
  },
}
const avgAttr = p => { const v = Object.values(p.attrs || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
// Real scoring for the league's actual scorers (a current season, give or take):
// the board leans on these, so a 41-year-old LeBron doesn't lead the league at 29
const REAL_PPG = {
  'Luka Doncic': 32, 'Shai Gilgeous-Alexander': 31.5, 'Giannis Antetokounmpo': 29.5, 'Tyrese Maxey': 28.5, 'Nikola Jokic': 28,
  'Anthony Edwards': 28, 'Jaylen Brown': 28, 'Donovan Mitchell': 27.5, 'Jalen Brunson': 27, 'Kawhi Leonard': 27,
  'Cade Cunningham': 26.5, 'Stephen Curry': 26.5, 'Lauri Markkanen': 26, 'Austin Reaves': 26, 'Kevin Durant': 25.5,
  'Jamal Murray': 25.5, 'Devin Booker': 25, 'James Harden': 25, 'Victor Wembanyama': 24.5, 'Joel Embiid': 24.5,
  'Jayson Tatum': 24, 'Karl-Anthony Towns': 23.5, 'Pascal Siakam': 23.5, 'Trae Young': 23, 'Zion Williamson': 22.5,
  'Paolo Banchero': 22.5, 'Jalen Johnson': 22.5, 'Alperen Sengun': 22, 'Jalen Williams': 22, 'Franz Wagner': 22,
  'Kyrie Irving': 22, 'Trey Murphy III': 22, 'Anthony Davis': 21.5, 'LaMelo Ball': 21.5, 'LeBron James': 21,
  'Ja Morant': 21, 'Tyler Herro': 21, 'Damian Lillard': 21, 'Cooper Flagg': 20.5, 'Scottie Barnes': 20.5,
  'Jaren Jackson Jr.': 20.5, 'Zach LaVine': 20, 'Evan Mobley': 20, 'Brandon Miller': 20, 'Desmond Bane': 19.5,
  'Jalen Green': 19, 'Darius Garland': 19, 'Bam Adebayo': 18.5, 'Derrick White': 18.5, 'Chet Holmgren': 18,
  'Josh Giddey': 18, 'Amen Thompson': 18, 'Mikal Bridges': 17.5, 'Domantas Sabonis': 17,
}
// (his place is among the whole field, not the top seven: the board shows the top five and, when he isn't in it, his
// own row under them with his real rank. Before, he was ranked against the top seven only, so he read No. 8 every time)
function boardOf(def, field, you) {
  const mine = { name: you.name, team: you.team, value: you.value, me: true }
  const all = [...field, mine].sort((a, b) => b.value - a.value).map((x, i) => ({ ...x, rank: i + 1 }))
  const me = all.find(x => x.me)
  const top = all.slice(0, 5)
  return { label: def.label, key: def.key, rows: me.rank <= 5 ? top : [...top, me], rank: me.rank, of: all.length }
}
// The field's lines for one league: every player in the pool, unsorted (see leaderBoard)
function fieldOf(def, sport, pool, r) {
  // basketball: the real scorers in the pool, at their real averages give or take a point
  const real = sport === 'bucket' ? (pool || []).filter(p => REAL_PPG[p.name] != null) : []
  if (real.length >= 4) {
    const seen = new Set()
    return real.filter(p => !seen.has(p.name) && seen.add(p.name)).map(p => ({ name: p.name, team: p.team, value: +(REAL_PPG[p.name] + (r() - 0.5) * 2).toFixed(1) }))
  }
  const rate = def.rate ?? avgAttr
  const named = new Set()   // (an all-time pool can list a player twice, once per team)
  if (def.season) {
    // the whole pool plays the year: expected total x a season's luck, then a Poisson count
    const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
    const poisson = lam => { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r() } while (p > L); return k - 1 }
    return (pool || []).filter(p => p.attrs && !named.has(p.name) && named.add(p.name))
      .map(p => ({ name: p.name, team: p.team, value: Math.min(def.max, poisson(def.mu(rate(p)) * Math.min(def.luck, Math.exp(normal() * def.sigma - def.sigma * def.sigma / 2)))) }))
  }
  // (def.curve: the value comes from his place in the field, best rated first, with a little luck in the order)
  const order = [...(pool || [])].filter(p => p.attrs && (!def.unique || (!named.has(p.name) && named.add(p.name))))
  const key = new Map(order.map(p => [p, rate(p) + (def.curve ? (r() - 0.5) * 2 * (def.shuffle ?? 0) : 0)]))
  return order.sort((a, b) => key.get(b) - key.get(a)).map((p, i) => {
    let v = (def.curve ? def.curve(i) : def.base + (rate(p) - 5.2) * def.per) + (r() - 0.5) * 2 * def.noise
    v = def.int ? Math.max(0, Math.round(v)) : def.dec ? +Math.max(0, v).toFixed(def.dec) : Math.max(0, Math.round(v))
    return { name: p.name, team: p.team, value: v }
  })
}
// An All-Time season: `league` is the current league at the position, `pool` the legends. The legends can't each be
// scored off their ratings: every one of them rates like a star, and the pool lists about three per franchise (some
// twice, once per team), so all of them got a starter's year at a star's rate. 2026-11-17: the 50th QB threw for
// 4,000 yards and the 80th back ran for 1,350, so a 4,000-yard season read about 48th. A league still has one
// passing title and a few dozen starters, so the year's lines are the current league's (the same model, the same
// seed), and the legends take them in order of their ratings, with a little luck in the order so the same legend
// doesn't lead every year. The same line ranks the same in both modes.
const AT_SHUFFLE = 0.6
function legendsField(def, sport, pool, league, r) {
  const lines = fieldOf(def, sport, league, r).map(x => x.value).sort((a, b) => b - a)
  const rate = def.rate ?? avgAttr
  const named = new Set()
  const legends = (pool || []).filter(p => p.attrs && !named.has(p.name) && named.add(p.name))
  const key = new Map(legends.map(p => [p, rate(p) + (r() - 0.5) * 2 * AT_SHUFFLE]))
  return legends.sort((a, b) => key.get(b) - key.get(a)).slice(0, lines.length).map((p, i) => ({ name: p.name, team: p.team, value: lines[i] }))
}
// the year's lines at the position (his own not among them); `league`: an All-Time season, see legendsField.
// `lines`: the season's lines already drawn for named players ({ [name]: { [stat]: value } }: basketball's award
// contenders, lib/bucketAwards bucketLeagueLines). A player there shows that number here, so the MVP card and the
// leaders list never disagree.
export function leaderField({ sport, pos, pool, seed, league = null, lines = null }) {
  const def = LEADER_STAT[sport]?.[pos]
  if (!def) return null
  const r = seeded(`leaders-${seed}`)
  const field = league && league !== pool ? legendsField(def, sport, pool, league, r) : fieldOf(def, sport, pool, r)
  return lines ? field.map(x => (lines[x.name]?.[def.key] != null ? { ...x, value: lines[x.name][def.key] } : x)) : field
}
export function leaderBoard({ sport, pos, pool, seed, you, league = null, lines = null }) {
  const def = LEADER_STAT[sport]?.[pos]
  if (!def) return null
  return boardOf(def, leaderField({ sport, pos, pool, seed, league, lines }), you)
}
// Football: a season award's men at the leaders list's stats (utils/simulation calc*Result → leaderBoard `lines`),
// so the award card and the list agree. The award's men ({ [name]: { seasonRushYds: … } }, lib/seasonFacts leaderBoard `lines`):
// the winner (an All-Pro: the whole team shown) at the number his award card shows
const AWARD_STAT = { passYds: 'seasonPassYds', rushYds: 'seasonRushYds', recYds: 'seasonRecYds', sacks: 'seasonSacks', tackles: 'seasonTackles', pancakes: 'seasonPancakes', points: 'seasonPoints' }
export function nflAwardLeaderLines(award) {
  if (!award) return null
  const out = {}
  const add = (who, st, defense) => {
    if (!who?.name || who.isUser || !st) return
    const line = (out[who.name] ??= {})
    for (const [k, key] of Object.entries(AWARD_STAT)) if (st[k] != null) line[key] = st[k]
    if (defense && st.ints != null) line.seasonINTs = st.ints   // (a defender's picks; a quarterback's ints are thrown)
  }
  if (award.line) award.line.forEach(p => add(p, p.stats, false))   // OL / K All-Pro teams
  else add(award.winner, award.winnerStats, award.winnerStats?.totalYds == null)
  if (award.protector?.winner) add(award.protector.winner, award.protector.winnerStats, false)
  return Object.keys(out).length ? out : null
}
export const leaderStatKey = (sport, pos) => LEADER_STAT[sport]?.[pos]?.key ?? null

// ── Headlines ────────────────────────────────────────────────────────────────
const pick = (r, a) => a[Math.floor(r() * a.length)]
export function headlineFor(ev, r = Math.random) {
  const { name, team, opp, n, label } = ev
  switch (ev.type) {
    case 'streak': if (ev.soccer) return pick(r, [`${team} make it ${n} wins in a row`, `${n} straight wins for ${team}`, `${name} has ${team} flying: ${n} on the bounce`])
      return pick(r, [`${team} make it ${n} straight`, `${n} in a row — ${team} are rolling`, `${name} has ${team} on a ${n}-game heater`])
    case 'skid': if (ev.soccer) return pick(r, [`${team} without a win in ${n}`, `Pressure on the manager: ${n} without a win for ${team}`, `${team} searching for answers after ${n} winless`])
      return pick(r, [`${team} drop ${n} straight`, (globalThis.__appSafe ? `Pressure mounts: ${n}-game skid for ${team}` : `Pressure mounts: ${n}-game skid in ${team.split(' ').slice(-1)[0]} land`), `${team} searching for answers after ${n} losses`])
    case 'big': if (ev.soccer || ev.pos === 'st') return pick(r, [`${name} stars against ${opp}: ${label}`, `${opp} have no answer to ${name} (${label})`, `${label[0].toUpperCase()}${label.slice(1)} for ${name} against ${opp}`])
      if (ev.pos === 'k') return ev.gw ? pick(r, [`${name} beats ${opp} at the gun: ${label}`, `Walk-off: ${name} wins it for ${team}`, `${team} survive ${opp} on ${name}'s leg (${label})`]) : pick(r, [`${name} perfect against ${opp}: ${label}`, `${label} for ${name} as ${team} handle ${opp}`])
      return pick(r, [`${name} torches ${opp}: ${label}`, `${name} takes over against ${opp} (${label})`, `${opp} had no answer for ${name} (${label})`])
    case 'bust': if (ev.soccer || ev.pos === 'st') return pick(r, [`${opp} keep ${name} quiet`, `A frustrating afternoon for ${name} against ${opp}`, `${name} and ${team} come unstuck against ${opp}`])
      if (ev.pos === 'k') return pick(r, [`A missed kick costs ${team} at ${opp}`, `${name} misses late, ${team} fall to ${opp}`, `Rough day for ${name} in ${opp} loss`])
      return pick(r, [`Rough night for ${name} in ${opp} loss`, `${opp} bottle up ${name}`, `${name}, ${team} stumble at ${opp}`])
    // (soccer: 'Moussa Ndiaye reaches Hat-trick' read wrong; a run of results is the club's, the rest are his)
    case 'milestone': if (ev.soccer) { const L = /^hat-trick$/i.test(label) ? 'a hat-trick' : label.toLowerCase().startsWith('a ') || /^\d/.test(label) ? label : label.toLowerCase(); const U = L[0].toUpperCase() + L.slice(1); return /win|unbeaten/i.test(label) ? pick(r, [`${U} for ${team}`, `${team} keep it going: ${L}`]) : /^\d/.test(L) ? pick(r, [`${name} reaches ${L}`, `${U} for ${name}`]) : pick(r, [`${U} for ${name}`, `${U} for ${name} against ${opp}`]) }
      // (a night, not a total: "A two-homer game", "Three home runs in a game" lead the line as written; mid-sentence
      // they read "hits A two-homer game", audit 12-15)
      if (/^(?:an? |two |three |four |five )/i.test(label)) return pick(r, [`${label} for ${name}`, `Milestone: ${label} for ${name}`, `${label} for ${name} as ${team} keep pace`])
      return pick(r, [`${name} reaches ${label}`, `Milestone: ${label} for ${name}`, `${name} hits ${label} as ${team} keep pace`])
    case 'record': return `${name} sets the all-time record — ${label}`
    case 'clinch': return pick(r, [`${team} clinch a playoff berth`, `Playoffs: ${team} are in`, `${name} leads ${team} to the postseason`])
    case 'out': return pick(r, [`${team} eliminated from playoff contention`, `Season slips away for ${team}`])
    case 'moment': return label
    case 'race': return pick(r, [`${name} in the ${label} conversation`, `${label} watch: ${name} climbing`, `Voters noticing ${name}'s season`])
    default: return label || ''
  }
}

// The wire's two playoff lines are written off a win count (ten wins, fifty in basketball: lib/seasonDirector.js),
// not off the standings, so "clinch a playoff berth" could run over a season that then read MISSED THE PLAYOFFS (or
// "eliminated" over one that got in). Where the season's real fate is known, a line that contradicts it is dropped:
// `fate` is { clinched, eliminated } from the standings; the wire and the Season story show what is left.
const CLINCH_LINE = /clinch(es)? a playoff berth$|^Playoffs: .+ (are|is) in$|\bto the postseason$/
const OUT_LINE = /eliminated from playoff contention$|^Season slips away for /
export function trueWire(headlines, fate) {
  if (!fate || !Array.isArray(headlines)) return headlines
  return headlines.filter(h => { const t = typeof h === 'string' ? h : h?.text ?? ''; return !((!fate.clinched && CLINCH_LINE.test(t)) || (!fate.eliminated && OUT_LINE.test(t))) })
}

// The decisions themselves live in scenarios.js.
