// CURRENT pitchers for baseball, Build-A-Player's fourth sport (pool key 'current', label CURRENT = 2026 MLB rosters).
// Same row shape as data/mlb-batters.js, attrs on the 0-11 grade scale (F=0, D=1, C-=2, C=3, C+=4, B-=5, B=6, B+=7,
// A-=8, A=9, A+=10, S=11), integer attrs with the PIT_TYPES of data/mlb-attrs.js; a pitch he doesn't throw is null.
// (splitter: kept on the row, unused: his splitter is graded into Changeup, the owner 2026-11-28)
//
// WHO IS IN   Three per club (the owner, 2026-11-28): the club's three most valuable arms, 2026 WAR + 0.3 x 2025 WAR +
//   2026 innings / 100 (MLB Stats API sabermetrics), a reliever's WAR counted 1.6 times for the leverage he pitches in,
//   so an elite closer can be one of the three. Two ride along as a fourth: an ace who lost most of 2026 to injury and
//   is still the club's (Garrett Crochet), and Shohei Ohtani (in both files). 92 men. team = the club he finished the 2026 season with (free agents included at their 2026 club; a mid-season
//   trade counts for his last club). position 'pit'; role = 'SP' | 'CL' | 'RP' as above. Shohei Ohtani is in both files
//   (LAD DH and LAD SP, the same id and bio). starter: true = the ace, one per club, the pitcher a build replaces: the
//   best starter by 2026 WAR + half his 2025 WAR (San Diego: Michael King, since Casey Mize is no longer in the three).
// BIO   as in mlb-batters.js (MLB Stats API people, ESPN roster numbers and ids, skin sampled from the ESPN headshot).
//
// SOURCES (2025 and 2026 regular seasons and postseasons; velocity, fastball, control, stamina and composure pulled
// 2026-11-07, the pitches 2026-11-28)
//   Baseball Savant / Statcast: custom pitcher leaderboard (BB%, zone rate), pitch arsenals (average speed and usage by
//     pitch), pitch arsenal stats (leaderboard/pitch-arsenal-stats, csv: run value per 100 pitches, whiff rate, pitches
//     and usage by pitch type, every pitcher with a plate appearance ended on it), pitch movement (vertical and
//     horizontal break against pitches of the same speed and release).
//   MLB Stats API: season lines (IP, G, GS, saves, blown saves, holds), sabermetrics (WAR, FIP, shutdowns and
//     meltdowns), RISP and late-and-close splits against, postseason lines.
//   Baseball-Reference team pages: Win Probability Added (WPA/LI, Clutch) for the regular season and postseason.
//
// RUBRIC  2026 counts double 2025; every input is a z-score over the pool, blended per trait, pulled toward the pool
//   by sample, cut on percentiles.
//   velocity    average speed of his hardest fastball (four-seam, sinker or cutter) thrown 12%+ of the time
//   fastball    his four-seamer / sinker / two-seamer: 45% shape against average for its speed and release (ride on a
//               four-seamer, sink and run on a sinker, run on any of them), 55% fastball run value per 100 pitches
//   slider      his best slider, sweeper or slurve; curveball his curveball or knuckle curve (Savant files the knuckle
//               curve as a curveball); changeup his changeup, splitter or forkball, whichever grades best (full credit);
//               cutter his cutter. Each pitch: 50% run value per 100, 50% whiff rate (2026 double, pitch-weighted),
//               regressed on pitches thrown (pitches / (pitches + 250)), plus a small usage credit (0.12 z), graded
//               only against the pool's pitchers who throw that pitch 4%+ of the time (the pool: 1,200+ weighted
//               pitches, about 40 weighted innings), so a B slider is a B among sliders. Under 4% of his pitches
//               (2025-26, 2026 double): he doesn't throw it, null.
//   control     75% walk rate (lower is better), 25% zone rate
//   stamina     55% innings per appearance, 45% innings per season (so a starter outranks a reliever, a 200-inning
//               starter a five-and-done one)
//   composure   25% WPA/LI per 200 IP, 10% Baseball-Reference Clutch, 20% OPS against with runners in scoring position,
//               15% OPS against late and close (both regressed to his own), 10% shutdowns minus meltdowns, 8% save
//               conversion (5+ chances), 15% postseason WPA, small credit for postseason innings
//   Grade cut (percentile of the pool, for a pitch of its throwers): S top 1.5%, A+ next 3%, A next 5%, A- next 8%,
//   B+ 11%, B 14%, B- 15%, C+ 14%, C 12%, C- 9%, D 5%, F the rest. A rotation regular sits around C+ to B.

export const MLB_PITCHERS = [
  // ─── ARI ────────────────────────────────────────────────────────────
  { name: 'Eduardo Rodriguez', short: 'Rodriguez', team: 'ARI', number: 57, height: 74, weight: 231, age: 33, bats: 'L', throws: 'L', skin: '#aa7258', espn: 32675, mlb: 593958, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 5, slider: null, curveball: 5, changeup: 5, cutter: 4, control: 5, stamina: 10, composure: 6, splitter: null } },
  { name: 'Brandon Pfaadt', short: 'Pfaadt', team: 'ARI', number: 32, height: 76, weight: 220, age: 28, bats: 'R', throws: 'R', skin: '#bc7e69', espn: 4721302, mlb: 694297, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 6, slider: 5, curveball: 5, changeup: 4, cutter: 6, control: 9, stamina: 8, composure: 3, splitter: null } },
  { name: 'Michael Soroka', short: 'Soroka', team: 'ARI', number: 34, height: 77, weight: 250, age: 29, bats: 'R', throws: 'R', skin: '#b87d69', espn: 34984, mlb: 647336, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 5, slider: 8, curveball: null, changeup: 2, cutter: 5, control: 7, stamina: 7, composure: 6, splitter: null } },

  // ─── ATH ────────────────────────────────────────────────────────────
  { name: 'J.T. Ginn', short: 'Ginn', team: 'ATH', number: 35, height: 74, weight: 200, age: 27, bats: 'R', throws: 'R', skin: '#c69476', espn: 4414002, mlb: 669372, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 9, slider: 5, curveball: null, changeup: 8, cutter: 5, control: 3, stamina: 7, composure: 5, splitter: null } },
  { name: 'Gage Jump', short: 'Jump', team: 'ATH', number: 61, height: 72, weight: 200, age: 23, bats: 'L', throws: 'L', skin: '#c4856a', espn: 5023852, mlb: 695611, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 1, slider: 5, curveball: 5, changeup: 3, cutter: null, control: 3, stamina: 7, composure: 3, splitter: null } },
  { name: 'Jacob Lopez', short: 'Lopez', team: 'ATH', number: 57, height: 76, weight: 220, age: 28, bats: 'L', throws: 'L', skin: '#cc9272', espn: 42239, mlb: 682052, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 1, fastball: 6, slider: 5, curveball: null, changeup: 0, cutter: 6, control: 3, stamina: 7, composure: 3, splitter: null } },

  // ─── ATL ────────────────────────────────────────────────────────────
  { name: 'Chris Sale', short: 'Sale', team: 'ATL', number: 51, height: 78, weight: 180, age: 37, bats: 'L', throws: 'L', skin: '#be7f5d', espn: 30948, mlb: 519242, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 6, slider: 9, curveball: null, changeup: 5, cutter: null, control: 10, stamina: 9, composure: 10, splitter: null } },
  { name: 'Tyler Mahle', short: 'Mahle', team: 'ATL', number: 54, height: 75, weight: 212, age: 32, bats: 'R', throws: 'R', skin: '#ae8071', espn: 34973, mlb: 641816, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 6, slider: 0, curveball: null, changeup: 5, cutter: 3, control: 6, stamina: 8, composure: 8, splitter: 4 } },
  { name: 'Dylan Lee', short: 'Lee', team: 'ATL', number: 52, height: 75, weight: 214, age: 32, bats: 'L', throws: 'L', skin: '#cd906b', espn: 41455, mlb: 669276, starter: false, position: 'pit', role: 'RP',
    attrs: { velocity: 4, fastball: 5, slider: 10, curveball: null, changeup: 7, cutter: null, control: 8, stamina: 4, composure: 6, splitter: null } },

  // ─── BAL ────────────────────────────────────────────────────────────
  { name: 'Trevor Rogers', short: 'Rogers', team: 'BAL', number: 28, height: 77, weight: 230, age: 28, bats: 'L', throws: 'L', skin: '#c8907a', espn: 39640, mlb: 669432, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 8, slider: 6, curveball: null, changeup: 3, cutter: 7, control: 10, stamina: 9, composure: 6, splitter: null } },
  { name: 'Kyle Bradish', short: 'Bradish', team: 'BAL', number: 38, height: 75, weight: 215, age: 30, bats: 'R', throws: 'R', skin: '#cc9680', espn: 4311625, mlb: 680694, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 9, slider: 5, curveball: 7, changeup: null, cutter: null, control: 3, stamina: 7, composure: 3, splitter: null } },
  { name: 'Shane Baz', short: 'Baz', team: 'BAL', number: 34, height: 75, weight: 200, age: 27, bats: 'R', throws: 'R', skin: '#ca8f75', espn: 39639, mlb: 669358, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 5, slider: null, curveball: 6, changeup: 1, cutter: 6, control: 6, stamina: 10, composure: 4, splitter: null } },

  // ─── BOS ────────────────────────────────────────────────────────────
  { name: 'Ranger Suarez', short: 'Suarez', team: 'BOS', number: 55, height: 73, weight: 217, age: 31, bats: 'L', throws: 'L', skin: '#bf7850', espn: 39817, mlb: 624133, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 1, fastball: 6, slider: 7, curveball: 8, changeup: 5, cutter: 4, control: 6, stamina: 9, composure: 8, splitter: null } },
  { name: 'Garrett Crochet', short: 'Crochet', team: 'BOS', number: 35, height: 78, weight: 245, age: 27, bats: 'L', throws: 'L', skin: '#cc907a', espn: 4297835, mlb: 676979, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 5, slider: 7, curveball: null, changeup: 7, cutter: 7, control: 8, stamina: 7, composure: 7, splitter: null } },
  { name: 'Payton Tolle', short: 'Tolle', team: 'BOS', number: 70, height: 78, weight: 250, age: 24, bats: 'L', throws: 'L', skin: '#c0805e', espn: 4966140, mlb: 801139, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 5, slider: null, curveball: 8, changeup: null, cutter: 8, control: 9, stamina: 7, composure: 7, splitter: null } },
  { name: 'Sonny Gray', short: 'Gray', team: 'BOS', number: 54, height: 70, weight: 190, age: 37, bats: 'R', throws: 'R', skin: '#d59472', espn: 32082, mlb: 543243, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 9, slider: 8, curveball: 6, changeup: 3, cutter: 3, control: 8, stamina: 10, composure: 7, splitter: null } },

  // ─── CHC ────────────────────────────────────────────────────────────
  { name: 'Kevin Gausman', short: 'Gausman', team: 'CHC', number: 12, height: 74, weight: 205, age: 35, bats: 'L', throws: 'R', skin: '#ab7b63', espn: 32667, mlb: 592332, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 8, slider: 2, curveball: null, changeup: 9, cutter: null, control: 7, stamina: 10, composure: 7, splitter: 8 } },
  { name: 'David Peterson', short: 'Peterson', team: 'CHC', number: 19, height: 78, weight: 240, age: 31, bats: 'L', throws: 'L', skin: '#ba7f76', espn: 40921, mlb: 656849, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 3, slider: 6, curveball: 5, changeup: 2, cutter: null, control: 4, stamina: 8, composure: 3, splitter: null } },
  { name: 'Matthew Boyd', short: 'Boyd', team: 'CHC', number: 16, height: 75, weight: 223, age: 35, bats: 'L', throws: 'L', skin: '#c08c76', espn: 34401, mlb: 571510, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 5, slider: 6, curveball: 5, changeup: 7, cutter: null, control: 8, stamina: 9, composure: 4, splitter: null } },

  // ─── CHW ────────────────────────────────────────────────────────────
  { name: 'Sean Burke', short: 'Burke', team: 'CHW', number: 59, height: 78, weight: 240, age: 26, bats: 'R', throws: 'R', skin: '#c29a86', espn: 4867679, mlb: 680732, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 6, slider: 3, curveball: 6, changeup: null, cutter: 8, control: 5, stamina: 9, composure: 8, splitter: null } },
  { name: 'Davis Martin', short: 'Martin', team: 'CHW', number: 65, height: 74, weight: 215, age: 29, bats: 'L', throws: 'R', skin: '#bb866f', espn: 42823, mlb: 663436, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 4, slider: 4, curveball: 7, changeup: 2, cutter: 7, control: 6, stamina: 8, composure: 5, splitter: null } },
  { name: 'Grant Taylor', short: 'Taylor', team: 'CHW', number: 31, height: 75, weight: 230, age: 24, bats: 'R', throws: 'R', skin: '#c38f80', espn: 4927630, mlb: 691799, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 10, fastball: 10, slider: 7, curveball: 9, changeup: null, cutter: null, control: 5, stamina: 5, composure: 9, splitter: null } },

  // ─── CIN ────────────────────────────────────────────────────────────
  { name: 'Chase Burns', short: 'Burns', team: 'CIN', number: 26, height: 75, weight: 210, age: 23, bats: 'R', throws: 'R', skin: '#b88565', espn: 4927516, mlb: 695505, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 4, slider: 11, curveball: null, changeup: 1, cutter: null, control: 4, stamina: 7, composure: 7, splitter: null } },
  { name: 'Andrew Abbott', short: 'Abbott', team: 'CIN', number: 41, height: 72, weight: 192, age: 27, bats: 'L', throws: 'L', skin: '#c29278', espn: 4414528, mlb: 671096, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 3, slider: 4, curveball: 3, changeup: 6, cutter: null, control: 5, stamina: 9, composure: 4, splitter: null } },
  { name: 'Rhett Lowder', short: 'Lowder', team: 'CIN', number: 25, height: 73, weight: 200, age: 24, bats: 'R', throws: 'R', skin: '#b4856b', espn: 4758873, mlb: 695076, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 5, slider: 2, curveball: null, changeup: 2, cutter: null, control: 5, stamina: 7, composure: 2, splitter: null } },

  // ─── CLE ────────────────────────────────────────────────────────────
  { name: 'Parker Messick', short: 'Messick', team: 'CLE', number: 77, height: 72, weight: 225, age: 26, bats: 'L', throws: 'L', skin: '#c59681', espn: 4619898, mlb: 800048, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 10, slider: 2, curveball: 0, changeup: 7, cutter: 6, control: 7, stamina: 8, composure: 7, splitter: null } },
  { name: 'Gavin Williams', short: 'Williams', team: 'CLE', number: 32, height: 78, weight: 250, age: 27, bats: 'L', throws: 'R', skin: '#b98c7c', espn: 4345076, mlb: 668909, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 4, slider: 9, curveball: 7, changeup: null, cutter: 4, control: 4, stamina: 10, composure: 8, splitter: null } },
  { name: 'Cade Smith', short: 'Smith', team: 'CLE', number: 36, height: 77, weight: 230, age: 27, bats: 'R', throws: 'R', skin: '#ce9c87', espn: 4987924, mlb: 671922, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 8, fastball: 6, slider: 4, curveball: null, changeup: 9, cutter: null, control: 7, stamina: 5, composure: 11, splitter: 9 } },

  // ─── COL ────────────────────────────────────────────────────────────
  { name: 'Kyle Freeland', short: 'Freeland', team: 'COL', number: 21, height: 76, weight: 202, age: 33, bats: 'L', throws: 'L', skin: '#bf8671', espn: 33839, mlb: 607536, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 1, fastball: 1, slider: 5, curveball: 7, changeup: 2, cutter: 4, control: 10, stamina: 8, composure: 1, splitter: null } },
  { name: 'Ryan Feltner', short: 'Feltner', team: 'COL', number: 18, height: 76, weight: 200, age: 30, bats: 'R', throws: 'R', skin: '#bd8c75', espn: 4019484, mlb: 663372, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 4, slider: 4, curveball: 0, changeup: 9, cutter: null, control: 5, stamina: 6, composure: 3, splitter: null } },
  { name: 'Brennan Bernardino', short: 'Bernardino', team: 'COL', number: 83, height: 76, weight: 216, age: 34, bats: 'L', throws: 'L', skin: '#a57157', espn: 35876, mlb: 657514, starter: false, position: 'pit', role: 'RP',
    attrs: { velocity: 1, fastball: 9, slider: null, curveball: 8, changeup: 5, cutter: 4, control: 6, stamina: 4, composure: 6, splitter: null } },

  // ─── DET ────────────────────────────────────────────────────────────
  { name: 'Framber Valdez', short: 'Valdez', team: 'DET', number: 59, height: 71, weight: 230, age: 32, bats: 'R', throws: 'L', skin: '#9e6747', espn: 36581, mlb: 664285, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 7, slider: 6, curveball: 8, changeup: 3, cutter: null, control: 5, stamina: 10, composure: 6, splitter: null } },
  { name: 'Jack Flaherty', short: 'Flaherty', team: 'DET', number: 9, height: 76, weight: 225, age: 31, bats: 'R', throws: 'R', skin: '#cd987c', espn: 33837, mlb: 656427, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 5, slider: 4, curveball: 7, changeup: null, cutter: null, control: 3, stamina: 7, composure: 5, splitter: null } },
  { name: 'Keider Montero', short: 'Montero', team: 'DET', number: 54, height: 73, weight: 145, age: 26, bats: 'R', throws: 'R', skin: '#b77b5a', espn: 5182933, mlb: 672456, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 8, slider: 5, curveball: 1, changeup: 5, cutter: null, control: 9, stamina: 7, composure: 8, splitter: null } },

  // ─── HOU ────────────────────────────────────────────────────────────
  { name: 'Hunter Brown', short: 'Brown', team: 'HOU', number: 58, height: 74, weight: 220, age: 28, bats: 'R', throws: 'R', skin: '#bc7e69', espn: 4717803, mlb: 686613, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 7, slider: 2, curveball: 8, changeup: 5, cutter: null, control: 3, stamina: 8, composure: 7, splitter: null } },
  { name: 'Peter Lambert', short: 'Lambert', team: 'HOU', number: 38, height: 74, weight: 208, age: 29, bats: 'R', throws: 'R', skin: '#c48067', espn: 39898, mlb: 663567, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 4, slider: 5, curveball: null, changeup: 5, cutter: 3, control: 4, stamina: 9, composure: 5, splitter: null } },
  { name: 'Josh Hader', short: 'Hader', team: 'HOU', number: 71, height: 75, weight: 188, age: 32, bats: 'L', throws: 'L', skin: '#bc8364', espn: 32760, mlb: 623352, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 6, fastball: 11, slider: 11, curveball: null, changeup: null, cutter: null, control: 5, stamina: 3, composure: 11, splitter: null } },

  // ─── KC ────────────────────────────────────────────────────────────
  { name: 'Michael Wacha', short: 'Wacha', team: 'KC', number: 52, height: 78, weight: 215, age: 35, bats: 'R', throws: 'R', skin: '#c29278', espn: 32640, mlb: 608379, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 6, slider: 3, curveball: 3, changeup: 7, cutter: 3, control: 9, stamina: 11, composure: 6, splitter: null } },
  { name: 'Noah Cameron', short: 'Cameron', team: 'KC', number: 65, height: 75, weight: 220, age: 27, bats: 'L', throws: 'L', skin: '#c38f80', espn: 4417208, mlb: 702070, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 4, slider: 4, curveball: 7, changeup: 7, cutter: 6, control: 6, stamina: 9, composure: 6, splitter: null } },
  { name: 'Seth Lugo', short: 'Lugo', team: 'KC', number: 67, height: 76, weight: 225, age: 36, bats: 'R', throws: 'R', skin: '#d09c8f', espn: 34873, mlb: 607625, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 2, slider: 2, curveball: 3, changeup: 1, cutter: 5, control: 7, stamina: 9, composure: 2, splitter: null } },

  // ─── LAA ────────────────────────────────────────────────────────────
  { name: 'Reid Detmers', short: 'Detmers', team: 'LAA', number: 48, height: 74, weight: 210, age: 27, bats: 'L', throws: 'L', skin: '#d69f84', espn: 4326697, mlb: 672282, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 4, slider: 8, curveball: 7, changeup: 6, cutter: null, control: 8, stamina: 7, composure: 8, splitter: null } },
  { name: 'Walbert Ureña', short: 'Ureña', team: 'LAA', number: 57, height: 72, weight: 210, age: 22, bats: 'R', throws: 'R', skin: '#b26f47', espn: 5197476, mlb: 700712, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 3, slider: 6, curveball: null, changeup: 10, cutter: null, control: 2, stamina: 8, composure: 6, splitter: null } },
  { name: 'Yusei Kikuchi', short: 'Kikuchi', team: 'LAA', number: 16, height: 72, weight: 210, age: 35, bats: 'L', throws: 'L', skin: '#cc9272', espn: 41415, mlb: 579328, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 1, slider: 4, curveball: 5, changeup: 5, cutter: null, control: 5, stamina: 7, composure: 3, splitter: 4 } },

  // ─── LAD ────────────────────────────────────────────────────────────
  { name: 'Tarik Skubal', short: 'Skubal', team: 'LAD', number: 29, height: 75, weight: 240, age: 29, bats: 'R', throws: 'L', skin: '#c59681', espn: 42409, mlb: 669373, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 10, slider: 5, curveball: 6, changeup: 11, cutter: null, control: 11, stamina: 10, composure: 10, splitter: null } },
  { name: 'Shohei Ohtani', short: 'Ohtani', team: 'LAD', number: 17, height: 76, weight: 210, age: 32, bats: 'L', throws: 'R', skin: '#c58e72', espn: 39832, mlb: 660271, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 9, slider: 9, curveball: 7, changeup: 4, cutter: null, control: 7, stamina: 6, composure: 9, splitter: 4 } },
  { name: 'Yoshinobu Yamamoto', short: 'Yamamoto', team: 'LAD', number: 18, height: 70, weight: 176, age: 28, bats: 'R', throws: 'R', skin: '#c4856a', espn: 4872587, mlb: 808967, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 9, slider: 6, curveball: 7, changeup: 9, cutter: 7, control: 7, stamina: 11, composure: 10, splitter: 8 } },
  { name: 'Tanner Scott', short: 'Scott', team: 'LAD', number: 66, height: 72, weight: 235, age: 32, bats: 'R', throws: 'L', skin: '#bb866f', espn: 35135, mlb: 656945, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 7, fastball: 3, slider: 10, curveball: null, changeup: null, cutter: null, control: 8, stamina: 4, composure: 8, splitter: null } },

  // ─── MIA ────────────────────────────────────────────────────────────
  { name: 'Sandy Alcantara', short: 'Alcantara', team: 'MIA', number: 22, height: 77, weight: 200, age: 31, bats: 'R', throws: 'R', skin: '#9f674d', espn: 35241, mlb: 645261, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 7, slider: 3, curveball: null, changeup: 4, cutter: 8, control: 8, stamina: 11, composure: 5, splitter: null } },
  { name: 'Eury Pérez', short: 'Pérez', team: 'MIA', number: 39, height: 80, weight: 220, age: 23, bats: 'R', throws: 'R', skin: '#9f694e', espn: 4917854, mlb: 691587, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 6, slider: 8, curveball: 4, changeup: 6, cutter: null, control: 3, stamina: 8, composure: 5, splitter: null } },
  { name: 'Janson Junk', short: 'Junk', team: 'MIA', number: 26, height: 74, weight: 197, age: 30, bats: 'R', throws: 'R', skin: '#b0887e', espn: 4881980, mlb: 676083, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 5, slider: 2, curveball: 2, changeup: 3, cutter: null, control: 11, stamina: 7, composure: 4, splitter: null } },

  // ─── MIL ────────────────────────────────────────────────────────────
  { name: 'Jacob Misiorowski', short: 'Misiorowski', team: 'MIL', number: 32, height: 79, weight: 201, age: 24, bats: 'R', throws: 'R', skin: '#b28376', espn: 5080761, mlb: 694819, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 11, fastball: 8, slider: 5, curveball: 9, changeup: null, cutter: 8, control: 7, stamina: 8, composure: 11, splitter: null } },
  { name: 'Dustin May', short: 'May', team: 'MIL', number: 21, height: 78, weight: 180, age: 29, bats: 'R', throws: 'R', skin: '#c0886e', espn: 40937, mlb: 669160, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 4, slider: 3, curveball: 4, changeup: 1, cutter: 6, control: 5, stamina: 8, composure: 2, splitter: null } },
  { name: 'Trevor Megill', short: 'Megill', team: 'MIL', number: 29, height: 80, weight: 253, age: 32, bats: 'L', throws: 'R', skin: '#b28376', espn: 40080, mlb: 656730, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 9, fastball: 7, slider: null, curveball: 11, changeup: null, cutter: null, control: 7, stamina: 4, composure: 11, splitter: null } },

  // ─── MIN ────────────────────────────────────────────────────────────
  { name: 'Joe Ryan', short: 'Ryan', team: 'MIN', number: 41, height: 74, weight: 205, age: 30, bats: 'R', throws: 'R', skin: '#c27f5c', espn: 42450, mlb: 657746, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 6, slider: 7, curveball: 6, changeup: 3, cutter: null, control: 10, stamina: 8, composure: 6, splitter: 2 } },
  { name: 'Connor Prielipp', short: 'Prielipp', team: 'MIN', number: 61, height: 74, weight: 210, age: 25, bats: 'L', throws: 'L', skin: '#cc907a', espn: 4620001, mlb: 687570, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 2, slider: 6, curveball: 7, changeup: 2, cutter: null, control: 6, stamina: 7, composure: 4, splitter: null } },
  { name: 'Taj Bradley', short: 'Bradley', team: 'MIN', number: 26, height: 74, weight: 220, age: 25, bats: 'R', throws: 'R', skin: '#b26f47', espn: 42480, mlb: 671737, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 6, slider: null, curveball: 6, changeup: 5, cutter: 10, control: 4, stamina: 9, composure: 5, splitter: 5 } },

  // ─── NYM ────────────────────────────────────────────────────────────
  { name: 'Nolan McLean', short: 'McLean', team: 'NYM', number: 26, height: 74, weight: 214, age: 25, bats: 'R', throws: 'R', skin: '#ce9b86', espn: 4433874, mlb: 690997, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 9, slider: 1, curveball: 8, changeup: 3, cutter: 4, control: 4, stamina: 8, composure: 6, splitter: null } },
  { name: 'Christian Scott', short: 'Scott', team: 'NYM', number: 45, height: 76, weight: 215, age: 27, bats: 'R', throws: 'R', skin: '#bd847f', espn: 4414215, mlb: 681035, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 5, slider: 5, curveball: 0, changeup: 2, cutter: 8, control: 4, stamina: 7, composure: 5, splitter: 2 } },
  { name: 'Sean Manaea', short: 'Manaea', team: 'NYM', number: 59, height: 77, weight: 245, age: 34, bats: 'R', throws: 'L', skin: '#a06a54', espn: 33244, mlb: 640455, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 1, fastball: 4, slider: 3, curveball: null, changeup: 0, cutter: 4, control: 9, stamina: 7, composure: 2, splitter: null } },

  // ─── NYY ────────────────────────────────────────────────────────────
  { name: 'Cam Schlittler', short: 'Schlittler', team: 'NYY', number: 31, height: 78, weight: 215, age: 25, bats: 'R', throws: 'R', skin: '#c59681', espn: 5134581, mlb: 693645, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 9, fastball: 9, slider: null, curveball: 7, changeup: null, cutter: 7, control: 7, stamina: 9, composure: 10, splitter: null } },
  { name: 'Max Fried', short: 'Fried', team: 'NYY', number: 54, height: 76, weight: 190, age: 32, bats: 'L', throws: 'L', skin: '#c7927c', espn: 32685, mlb: 608331, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 10, slider: 7, curveball: 8, changeup: 6, cutter: 8, control: 7, stamina: 8, composure: 8, splitter: null } },
  { name: 'David Bednar', short: 'Bednar', team: 'NYY', number: 53, height: 73, weight: 250, age: 32, bats: 'L', throws: 'R', skin: '#c7927c', espn: 38303, mlb: 670280, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 7, fastball: 3, slider: null, curveball: 9, changeup: 10, cutter: null, control: 6, stamina: 4, composure: 10, splitter: 10 } },

  // ─── PHI ────────────────────────────────────────────────────────────
  { name: 'Cristopher Sánchez', short: 'Sánchez', team: 'PHI', number: 61, height: 78, weight: 200, age: 29, bats: 'L', throws: 'L', skin: '#b37252', espn: 42359, mlb: 650911, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 11, slider: 7, curveball: null, changeup: 11, cutter: null, control: 9, stamina: 11, composure: 9, splitter: null } },
  { name: 'Jesús Luzardo', short: 'Luzardo', team: 'PHI', number: 44, height: 72, weight: 218, age: 29, bats: 'L', throws: 'L', skin: '#cd906b', espn: 39667, mlb: 666200, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 6, slider: 11, curveball: null, changeup: 7, cutter: null, control: 6, stamina: 11, composure: 9, splitter: null } },
  { name: 'Zack Wheeler', short: 'Wheeler', team: 'PHI', number: 45, height: 76, weight: 195, age: 36, bats: 'L', throws: 'R', skin: '#ce987c', espn: 31267, mlb: 554430, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 7, slider: 7, curveball: 10, changeup: 9, cutter: 5, control: 6, stamina: 9, composure: 8, splitter: 9 } },

  // ─── PIT ────────────────────────────────────────────────────────────
  { name: 'Paul Skenes', short: 'Skenes', team: 'PIT', number: 30, height: 78, weight: 260, age: 24, bats: 'R', throws: 'R', skin: '#ca8d75', espn: 4719507, mlb: 694973, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 7, slider: 6, curveball: null, changeup: 7, cutter: null, control: 7, stamina: 10, composure: 7, splitter: 2 } },
  { name: 'Braxton Ashcraft', short: 'Ashcraft', team: 'PIT', number: 35, height: 77, weight: 218, age: 27, bats: 'L', throws: 'R', skin: '#c48067', espn: 41282, mlb: 677952, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 6, slider: 5, curveball: 10, changeup: null, cutter: null, control: 10, stamina: 7, composure: 7, splitter: null } },
  { name: 'Mason Montgomery', short: 'Montgomery', team: 'PIT', number: 46, height: 74, weight: 205, age: 26, bats: 'L', throws: 'L', skin: '#c8907a', espn: 4424112, mlb: 682254, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 10, fastball: 8, slider: 8, curveball: 4, changeup: null, cutter: null, control: 4, stamina: 4, composure: 8, splitter: null } },

  // ─── SD ────────────────────────────────────────────────────────────
  { name: 'Michael King', short: 'King', team: 'SD', number: 34, height: 75, weight: 210, age: 31, bats: 'R', throws: 'R', skin: '#ba816a', espn: 40429, mlb: 650633, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 4, slider: 5, curveball: null, changeup: 7, cutter: null, control: 4, stamina: 8, composure: 9, splitter: null } },
  { name: 'Mason Miller', short: 'Miller', team: 'SD', number: 22, height: 77, weight: 200, age: 28, bats: 'R', throws: 'R', skin: '#c08c76', espn: 4730225, mlb: 695243, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 11, fastball: 7, slider: 11, curveball: null, changeup: null, cutter: null, control: 3, stamina: 5, composure: 10, splitter: null } },
  { name: 'Adrian Morejon', short: 'Morejon', team: 'SD', number: 50, height: 71, weight: 224, age: 27, bats: 'L', throws: 'L', skin: '#c18973', espn: 40917, mlb: 670970, starter: false, position: 'pit', role: 'RP',
    attrs: { velocity: 10, fastball: 9, slider: 4, curveball: null, changeup: 11, cutter: null, control: 7, stamina: 5, composure: 10, splitter: null } },

  // ─── SEA ────────────────────────────────────────────────────────────
  { name: 'Bryan Woo', short: 'Woo', team: 'SEA', number: 22, height: 74, weight: 205, age: 26, bats: 'R', throws: 'R', skin: '#ce9b86', espn: 4629089, mlb: 693433, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 5, slider: 5, curveball: null, changeup: 5, cutter: null, control: 11, stamina: 10, composure: 5, splitter: null } },
  { name: 'George Kirby', short: 'Kirby', team: 'SEA', number: 68, height: 76, weight: 215, age: 28, bats: 'R', throws: 'R', skin: '#d0a38d', espn: 42406, mlb: 669923, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 4, slider: 4, curveball: 3, changeup: 2, cutter: null, control: 9, stamina: 9, composure: 3, splitter: null } },
  { name: 'Logan Gilbert', short: 'Gilbert', team: 'SEA', number: 36, height: 78, weight: 215, age: 29, bats: 'R', throws: 'R', skin: '#ce9c87', espn: 41221, mlb: 669302, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 7, fastball: 4, slider: 6, curveball: null, changeup: 9, cutter: null, control: 8, stamina: 10, composure: 5, splitter: 8 } },

  // ─── SF ────────────────────────────────────────────────────────────
  { name: 'Logan Webb', short: 'Webb', team: 'SF', number: 62, height: 74, weight: 221, age: 29, bats: 'R', throws: 'R', skin: '#c58a7a', espn: 41216, mlb: 657277, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 9, slider: 4, curveball: null, changeup: 6, cutter: 3, control: 8, stamina: 11, composure: 6, splitter: null } },
  { name: 'Adrian Houser', short: 'Houser', team: 'SF', number: 12, height: 76, weight: 227, age: 33, bats: 'R', throws: 'R', skin: '#c38f80', espn: 32157, mlb: 605288, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 7, slider: 0, curveball: 3, changeup: 6, cutter: null, control: 7, stamina: 7, composure: 5, splitter: null } },
  { name: 'Landen Roupp', short: 'Roupp', team: 'SF', number: 65, height: 74, weight: 220, age: 28, bats: 'R', throws: 'R', skin: '#c08c76', espn: 4345404, mlb: 694738, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 7, slider: null, curveball: 8, changeup: 6, cutter: 7, control: 1, stamina: 8, composure: 6, splitter: null } },

  // ─── STL ────────────────────────────────────────────────────────────
  { name: 'Kyle Leahy', short: 'Leahy', team: 'STL', number: 62, height: 77, weight: 225, age: 29, bats: 'S', throws: 'R', skin: '#c1866b', espn: 5006093, mlb: 681517, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 6, slider: 4, curveball: 6, changeup: 4, cutter: null, control: 7, stamina: 6, composure: 7, splitter: null } },
  { name: 'Andre Pallante', short: 'Pallante', team: 'STL', number: 53, height: 72, weight: 215, age: 28, bats: 'R', throws: 'R', skin: '#b97961', espn: 4109034, mlb: 669467, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 7, slider: 6, curveball: 4, changeup: null, cutter: null, control: 6, stamina: 9, composure: 5, splitter: null } },
  { name: 'Michael McGreevy', short: 'McGreevy', team: 'STL', number: 36, height: 76, weight: 220, age: 26, bats: 'L', throws: 'R', skin: '#c4856a', espn: 4424141, mlb: 700241, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 6, slider: 1, curveball: 4, changeup: 5, cutter: 3, control: 7, stamina: 8, composure: 5, splitter: null } },

  // ─── TB ────────────────────────────────────────────────────────────
  { name: 'Drew Rasmussen', short: 'Rasmussen', team: 'TB', number: 57, height: 73, weight: 240, age: 31, bats: 'R', throws: 'R', skin: '#cd906b', espn: 42584, mlb: 656876, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 10, slider: null, curveball: null, changeup: 7, cutter: 9, control: 10, stamina: 9, composure: 11, splitter: null } },
  { name: 'Freddy Peralta', short: 'Peralta', team: 'TB', number: 51, height: 72, weight: 198, age: 30, bats: 'R', throws: 'R', skin: '#9a5c42', espn: 39825, mlb: 642547, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 5, fastball: 4, slider: 8, curveball: 6, changeup: 6, cutter: null, control: 3, stamina: 9, composure: 8, splitter: null } },
  { name: 'Nick Martinez', short: 'Martinez', team: 'TB', number: 28, height: 73, weight: 200, age: 36, bats: 'L', throws: 'R', skin: '#cd906b', espn: 33372, mlb: 607259, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 3, fastball: 8, slider: 2, curveball: 2, changeup: 6, cutter: 5, control: 11, stamina: 9, composure: 7, splitter: null } },

  // ─── TEX ────────────────────────────────────────────────────────────
  { name: 'Jacob deGrom', short: 'deGrom', team: 'TEX', number: 48, height: 76, weight: 180, age: 38, bats: 'L', throws: 'R', skin: '#ce987c', espn: 32796, mlb: 594798, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 4, slider: 9, curveball: 5, changeup: 8, cutter: null, control: 7, stamina: 9, composure: 6, splitter: null } },
  { name: 'MacKenzie Gore', short: 'Gore', team: 'TEX', number: 1, height: 74, weight: 193, age: 27, bats: 'L', throws: 'L', skin: '#cc9070', espn: 39636, mlb: 669022, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 6, fastball: 4, slider: 5, curveball: 5, changeup: 7, cutter: 5, control: 4, stamina: 9, composure: 3, splitter: null } },
  { name: 'Jacob Latz', short: 'Latz', team: 'TEX', number: 67, height: 74, weight: 185, age: 30, bats: 'R', throws: 'L', skin: '#d09378', espn: 3210625, mlb: 656641, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 5, fastball: 7, slider: 6, curveball: 5, changeup: 10, cutter: null, control: 5, stamina: 5, composure: 9, splitter: null } },

  // ─── TOR ────────────────────────────────────────────────────────────
  { name: 'Dylan Cease', short: 'Cease', team: 'TOR', number: 84, height: 74, weight: 200, age: 30, bats: 'R', throws: 'R', skin: '#b4856b', espn: 34943, mlb: 656302, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 6, slider: 10, curveball: 4, changeup: 9, cutter: null, control: 1, stamina: 10, composure: 8, splitter: null } },
  { name: 'José Soriano', short: 'Soriano', team: 'TOR', number: 40, height: 75, weight: 220, age: 28, bats: 'R', throws: 'R', skin: '#986448', espn: 40973, mlb: 667755, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 7, slider: 4, curveball: 10, changeup: 8, cutter: null, control: 3, stamina: 10, composure: 6, splitter: 7 } },
  { name: 'Louis Varland', short: 'Varland', team: 'TOR', number: 77, height: 73, weight: 205, age: 28, bats: 'L', throws: 'R', skin: '#cd987c', espn: 4917888, mlb: 686973, starter: false, position: 'pit', role: 'CL',
    attrs: { velocity: 10, fastball: 7, slider: 4, curveball: 8, changeup: 8, cutter: null, control: 6, stamina: 5, composure: 10, splitter: null } },

  // ─── WSH ────────────────────────────────────────────────────────────
  { name: 'Cade Cavalli', short: 'Cavalli', team: 'WSH', number: 24, height: 76, weight: 223, age: 28, bats: 'R', throws: 'R', skin: '#ba7f76', espn: 4308037, mlb: 676917, starter: true, position: 'pit', role: 'SP',
    attrs: { velocity: 8, fastball: 4, slider: 8, curveball: 10, changeup: 4, cutter: 4, control: 7, stamina: 8, composure: 6, splitter: null } },
  { name: 'Andrew Alvarez', short: 'Alvarez', team: 'WSH', number: 54, height: 75, weight: 215, age: 27, bats: 'L', throws: 'L', skin: '#b17767', espn: 4300668, mlb: 674841, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 2, fastball: 5, slider: 6, curveball: 9, changeup: 6, cutter: null, control: 2, stamina: 6, composure: 7, splitter: null } },
  { name: 'Connelly Early', short: 'Early', team: 'WSH', number: 19, height: 75, weight: 195, age: 24, bats: 'L', throws: 'L', skin: '#d18f6d', espn: 4863321, mlb: 813349, starter: false, position: 'pit', role: 'SP',
    attrs: { velocity: 4, fastball: 6, slider: 8, curveball: 2, changeup: 4, cutter: null, control: 5, stamina: 6, composure: 6, splitter: null } },
]
