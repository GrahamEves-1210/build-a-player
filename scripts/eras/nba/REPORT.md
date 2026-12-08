# NBA eras data: report

Two files for Career mode's eras: `src/data/eras/nba-60s.json` (seasons 1965-66 to 1989-90, 664 KB) and
`src/data/eras/nba-90s.json` (1995-96 to 2019-20, 895 KB). Real clubs, real rosters, real draft classes, real honors;
every player-season carries its own ten grades (0-11) in the game's guard or big keys. No invented players.

## Re-run

```
bash scripts/eras/nba/run.sh
```

That runs `extract_game.mjs` (the game's own ratings to `work/game_ratings.json`), `build.py <raw>` (the model and both
files) and `validate.py`. Python 3.9 stdlib and Node only; about 15 seconds; the output is byte-identical run to run.
The raw CSVs (17 MB) are not in the repo: `run.sh` reads them from **`~/bap-era-raw`** by default, or from a folder
given as its first argument (files used: nba_Player_Totals, nba_Advanced, nba_Player_Season_Info,
nba_Player_Career_Info, nba_Draft_Pick_History, nba_End_of_Season_Teams, nba_All-Star_Selections,
nba_Player_Award_Shares, nba_Team_Summaries). `work/` is generated and can be deleted.

The Wikipedia check is separate and optional (it needs the network):
`bash scripts/eras/nba/wiki_fetch.sh <folder>` saves each season's season, Finals and playoffs page (one request every
3 seconds, backing off on an error), then `python3 scripts/eras/nba/wiki_verify.py <folder>` compares them with the files.

## Games played and the rival league (later pass)

- **`gp`**: `{ "<season>": { "<players index>": games } }`, every kept row where the man played under three quarters of
  the schedule (Bird 1988-89: 6, Kobe 2014-15 absent from the file, Grant Hill 2002 and 2003). In an era career a man
  who played under half the season is listed behind the healthy men at his spot.
- **`aba`**: `{ "<players index>": [first, last] }`, a man's ABA seasons by the year each ended (from the totals file's
  `lg`), so the offseason cards say who came over from the rival league in 1976 (Erving, Malone, Gervin) and who came
  back from it (Rick Barry 1972-73).

## Method

1. **Lines.** One line per player-season (the full-season row; a traded player sits on the club he finished with).
   Each season is smoothed with its neighbours (30% of the year before, 20% of the year after, as minutes, so a
   20-game injury year leans on the healthy years around it). A rookie gets no look-ahead. Under 600 blended minutes
   the line is padded toward the player's own career rates and a replacement-level line for his group, so deep-bench
   men get modest grades, never zeros; a first or second-year man who barely played also gets a small lift from his
   draft slot.
2. **Inputs that exist in every season.** Rate stats are percentiles within that season among its regulars (points,
   rebounds, assists, free-throw attempts and fouls per 36, PER, WS/48, TS%, FG%, minutes a game; from 1973-74 also
   steals, blocks, offensive rebounds, BPM, DBPM). Absolute inputs: FT% (shrunk), three-point attempts per 36,
   three-point accuracy (shrunk) and three-point share, height, weight relative to height in that season, age.
3. **Fit.** Ridge regression of the game's hand ratings of today's players (396 of 399 found) on those inputs, one
   model per attr per group, plus one for the overall. Two input sets: "ext" from 1973-74 on, "core" before.
4. **Jump shot is absolute.** FT% and three-point volume and accuracy are not era-adjusted: a 1960s player has no
   threes and grades like a non-shooter with his free-throw touch. The short-line seasons (1994-95 to 1996-97) are
   scaled back. League-average jump shot: 3.3 (1966), 3.7 (1990), 4.3 (2002), 4.9 (2020), 5.1 in the game today.
5. **League level by rank.** Each season's players are ranked by the fitted overall and placed on today's
   distribution at the same rank per club, blended with the same map pooled over all seasons and eased across
   seasons. This is the level of every non-legend, and the "what did this season rank as" reading for legends.
6. **Legends: the card is the peak, every other season sits on an arc under it** (second pass).
   - A season composite in league standard deviations: PER, WS/48 and (from 1973-74) BPM as z-scores among that
     season's regulars, plus All-Star / All-NBA / MVP share, less a charge for a season mostly missed; eased with the
     seasons either side.
   - His season overall = card minus 3.5 points per standard deviation that the season sits below the average of his
     three best seasons in the card's club and years. So the card is reached only in his real peak window.
   - Age prior: a rookie is at least 6 under (3 if he was first-team All-NBA as a rookie), a second-year man 3 (1), a
     third-year man 1; one more point for every year under 22. Award votes cannot lift a rookie past that.
   - Never more than 4 under what the season itself ranks as in its league (so a long decline reads like the player
     he still was).
   - **Age fade** (third pass). The card cannot hold an older man far above what the season itself ranks as (that
     level is marked down for a part-time year): from 30 he may sit 3 over it, from 34 that margin shrinks a point a
     year, and once he has left the card's club nothing over. The lift a card's stint carries from its award seasons
     is half the average of its three best award seasons, so one MVP year (Unseld 1969, Rose 2011) no longer raises
     a whole decade.
   - **Awards read directly.** MVP: at least 95 for the winner, 89 + 9 x award share for anyone at 0.25 or more.
     All-NBA first team: at least 90. Both may lift a season above the card, by at most 9.8 (two grades' worth of
     overall). Half of a card's biggest lift is carried through the rest of that stint, so a card far under an MVP
     season (Nowitzki 86, Durant 89, Curry 91) gives a prime in the low 90s with the MVP year on top, not a
     saw-tooth. Nobody without an All-NBA place that season reads above 89 (90 before the third team existed), a
     third-team man above 91, a second-team man above 93.
   - A last pass per season guarantees the MVP is in the top 3 and the All-NBA first team in the top 12 (it found
     nothing left to lift).
   - Grades: the card's ten grades plus the model's change from the peak season, never more than one above the card,
     shifted together to the season's overall. Before the peak (24 and under) the shift comes out of the head and the
     shot and leaves the legs; after it (32 and over) it comes out of speed and bounce and leaves the head. A jump
     shot stays within a grade or two of the card.
   - A card is not anchored on a stint of fewer than 20 games (Mel Daniels' 11 NBA games are graded from production).
7. **Non-legends** follow the legends nearest them in that season, never pass the third-best legend at their group,
   lose a quarter of what they have over 76 as rookies (an eighth in year two), and get the same award floors and
   ceilings. The era part of the legends' disagreement with the model, attr by attr, is added at 70%.
8. **Rosters.** The club he finished with. Always in: its ten leaders in minutes, anyone with 500+ minutes for it,
   anyone with 1,000+ minutes that season wherever he played them (a late trade), and a legend with 300+; then by
   minutes up to 13; then, if needed, more to reach five guards-group and four bigs-group (nobody is dropped to
   make room). 21 player-seasons in 17 club-seasons sit beyond 13 (largest roster 15). Against the second pass this
   adds 2 rows to the 60s file and 30 to the 90s file (Garnett's 2014-15 with Minnesota among them); Steve Kerr was
   and is on the 1995-96 Bulls (fifth in minutes, sixth man: not one of the three starting guards).
   Always at least five guards-group and four bigs-group, five starters flagged as three guards + two bigs (what career.js starts), by games started
   x minutes where starts exist (1981-82 on), minutes before.

## Assumptions, guesses and gaps

- **Positions** are the dataset's own (already PG/SG/SF/PF/C, including the 1960s; a handful of rows with none were
  resolved from the career listing, height and assists). A player's **group is fixed for his career** (legends file
  first, then today's file, then where he played most minutes); inside it a PF season of a guards-group man reads SF
  and an SF season of a bigs-group man reads PF. The legends files put a few wings in bigs (Durant, Worthy): PF here.
- **41 player-seasons** are in the other group for one season because the club had fewer than four bigs (or five
  guards) among its 13 (listed below; never a legend). Those rows carry the other group's keys: read the group from
  the row's position.
- **Starters** are forced to 3 guards-group + 2 bigs-group.
- **`honors.roy` is an array of two in a shared year** (1971 Cowens and Petrie, 2000 Brand and Francis), a single
  index otherwise.
- **Jersey numbers**: none in the dataset. -1 except a legend on his card's club in his card's years.
- **Names.** `players[].n` is the best-known name (the dataset's, except Enes Kanter and Ron Artest, which it lists
  as Enes Freedom and Metta World Peace). The new top-level **`aka`** map, `{ "<players index>": [[fromSeason,
  toSeason, "name then"], ...] }` (END years, inclusive, clipped to the seasons he has a row in that file), gives the
  name of the time: Lew Alcindor 1970-71, Lloyd Free 1976-81, Akeem Olajuwon 1985-90, Don Smith (Zaid Abdul-Aziz)
  1969-76, Keith Wilkes 1975, Mahdi Abdul-Rahman (Walt Hazzard) 1973-74, Brian Williams (Bison Dele) 1996-98,
  Olivier Saint-Jean (Tariq Abdul-Wahad) 1998, Nenê Hilário 2003, Maurice Williams (Mo) 2004-05 (approximate), Jeff
  Pendergraph (Jeff Ayres) 2010-13, Metta World Peace (Ron Artest) 2012-16. Mahmoud Abdul-Rauf changed before the
  window. Nicknames and spellings (Tiny Archibald, Peja, Hedo) are left as the dataset has them.
- **Schools** in `draft[].college` and `players[].col` carry the name at the time of the draft: Pan American (the
  dataset's "University of Texas Rio Grande Valley"), Memphis State to 1994, Southwestern Louisiana and Northeast
  Louisiana to 1999, North Texas State to 1988, West Texas State to 1993, Southwest Missouri State to 2005, Southwest
  Texas State to 2003, Texas Western to 1967, Lamar Tech to 1971, Detroit to 1990, Nevada Southern to 1969, Loyola
  (CA) to 1973, North Carolina College to 1969, Arkansas AM&N to 1972, Maryland State to 1970, plus Long Beach
  State, Manhattan, Arkansas-Little Rock for the dataset's modern strings. Row counts are in the build output.
  Other schools keep the dataset's long forms ("University of Evansville", "Grambling State University").
- **Territorial picks** (through the 1965 draft) carry pick 0 and round 0 and the regular picks are renumbered, in
  `draft` and in `players[].d`: 1965 reads T Bradley, T Buntin, T Goodrich, 1 Hetzel, 2 Barry, 3 Stallworth, 4 Sloan,
  5 Cunningham. Chamberlain, Robertson, Lucas, DeBusschere, Hazzard, Heinsohn and the others drafted that way before
  the window have `d: [year, 0, club]`. The list of territorial picks is from memory.
- **Small forwards in the bigs group** because the game's legends files have them there (left as they are, for the
  owner to decide): Kevin Durant, James Worthy, Billy Cunningham, Jamal Mashburn, Detlef Schrempf, Danny Granger.
- **Draft**: `draft["1997"]` is the 1996 draft. Every pick who reached these rosters plus the first two rounds in
  full; later-round picks who never played are left out. A pick who played but never made a club's top 13 is -1 with
  his name. Men who came from the ABA (Erving, Gervin, Moses Malone, Gilmore, David Thompson) appear when they reach
  the NBA in 1976-77, already formed; Bird is in the 1978 class and first plays in 1980.
- **Honors that did not exist yet** are null or empty: All-Defense and Finals MVP before 1969, DPOY and Sixth Man
  before 1983, All-NBA third team before 1989, no All-Star Game in 1999. `scoring` is points a game with the usual
  minimum (total points before 1969-70).
- **2019-20**: `format.games` is 72, the most common number of games a club played (clubs played 64 to 75; the
  note says so). 2012-13 Boston and Indiana played 81.
- **`format` has one extra key**, `by`: "division" through 1970, "conference" after (what `playoffTeams` counts).
- **Colors** are from memory of each period's look per franchise (`static.py` COLORS); not checked against
  Wikipedia (its pages give them in prose, team by team). UI accents only.
- **Jump shot** has no jumper-only FG% behind it (no shot locations in the data).
- **No BPM, steals, blocks or offensive rebounds before 1973-74, no All-Defense before 1969.**
- **Cards against awards.** 162 of 252 anchored cards are reached exactly in the peak season; about 80 are lifted
  in that season by an MVP share or a first-team place (the biggest: Harden 2018 88 to 97, Nowitzki 2007 86 to 96,
  Rose 2011 88 to 98, Durant 2014 89 to 98, Iverson 2001 88 to 97); 11 are held a point or more under by the
  All-NBA ceiling (LeBron's 2019 Lakers card 95 to 91, Davis 2019, Ginobili 2007). Both lists are in the output.
- **Still looks off:** Oscar Robertson is 97 through 1969, above his 92 Milwaukee card (his Cincinnati prime
  out-produced his card years and is allowed up to 5 over); Derrick Rose reads 84-85 in 2019-20 (his
  production ranks about there; QA asked for about 82); Kareem's 1975 and 1982-83 dip to 89-90 on seasons with
  no All-NBA place; the 1966 league (9 clubs) has more 90+ players per club than later seasons because nearly
  every starter of note is a card; guards' top-three median is about 1.5 under today's file.
- **3 of today's players** were not found by name in the dataset (Ronald Holland II, Thomas Sorber, Jayden
  Quaintance) and are not in the training set.

## Wikipedia verification

Run on 2026-12-06 once the API stopped refusing requests (165 pages: each season's season, Finals and playoffs page,
saved to `~/bap-era-raw/wiki_nba/`). Verified for all 50 seasons with no differences: number of clubs, division and
conference membership of every club, champion, MVP, Finals MVP (the 47 seasons it existed), size of the playoff field
and the series length of every round. **Still from memory, not checked:** era colors, round names, the notes text,
the list of territorial picks, the name-change years and the old school names.
Regular-season length is the W+L in the dataset.

```
WIKIPEDIA VERIFICATION  (era files against saved Wikipedia pages; seasons 1966-1990 and 1996-2020, 50 in all)
  clubs           verified in 50 seasons, differs in 0
  divisions       verified in 50 seasons, differs in 0
  champion        verified in 50 seasons, differs in 0
  MVP             verified in 50 seasons, differs in 0
  Finals MVP      verified in 47 seasons, differs in 0
  playoff field   verified in 50 seasons, differs in 0
  series lengths  verified in 50 seasons, differs in 0
  differences: none
  not verified (page missing or not parseable; still from memory): nothing
  never checked against Wikipedia: regular-season length (it equals the W+L in the dataset), round names, era colors.
```

## Build output (model fit, era shape, legend anchor, award lifts, roster notes)

```
TRAINING SET (today's hand ratings joined to the dataset)
  guards 272, bigs 124, not found in the dataset: Ronald Holland II, Thomas Sorber, Jayden Quaintance

MODEL FIT  (ridge, lambda 6; "ext" adds steals/blocks/off. rebounds/BPM and is used from 1973-74, "core" before)
  group  set   attr                  R2    MAE    cvR2   cvMAE  cv<=1grd
  guard  core  jumpShot            0.59   1.02    0.52    1.11       51%
  guard  core  finishing           0.68   0.94    0.63    1.02       56%
  guard  core  passing             0.69   0.84    0.63    0.91       64%
  guard  core  handles             0.73   0.78    0.67    0.86       65%
  guard  core  perimeterDefense    0.41   1.20    0.30    1.32       48%
  guard  core  speed               0.46   0.86    0.35    0.95       63%
  guard  core  bounce              0.32   1.11    0.15    1.23       51%
  guard  core  size                0.73   0.87    0.72    0.89       64%
  guard  core  basketballIQ        0.72   0.76    0.67    0.82       69%
  guard  core  clutch              0.64   0.78    0.57    0.85       68%
  guard  core  ovr                 0.80   1.97    0.75    2.19       31%
  guard  ext   jumpShot            0.60   1.01    0.50    1.13       49%
  guard  ext   finishing           0.69   0.93    0.63    1.02       56%
  guard  ext   passing             0.70   0.82    0.63    0.90       64%
  guard  ext   handles             0.74   0.77    0.68    0.86       65%
  guard  ext   perimeterDefense    0.50   1.12    0.40    1.24       48%
  guard  ext   speed               0.46   0.85    0.34    0.94       62%
  guard  ext   bounce              0.32   1.11    0.14    1.24       52%
  guard  ext   size                0.74   0.87    0.72    0.90       64%
  guard  ext   basketballIQ        0.72   0.75    0.66    0.83       68%
  guard  ext   clutch              0.64   0.78    0.55    0.86       69%
  guard  ext   ovr                 0.81   1.93    0.76    2.14       31%
  big    core  jumpShot            0.73   0.89    0.58    1.08       56%
  big    core  finishing           0.68   0.81    0.56    0.93       63%
  big    core  rebounding          0.62   1.00    0.45    1.17       45%
  big    core  playmaking          0.71   0.88    0.54    1.08       60%
  big    core  interiorDefense     0.38   1.38    0.16    1.62       42%
  big    core  speed               0.63   1.02    0.50    1.16       51%
  big    core  bounce              0.47   1.20    0.30    1.37       44%
  big    core  size                0.53   0.85    0.50    0.87       64%
  big    core  basketballIQ        0.70   0.79    0.59    0.92       59%
  big    core  clutch              0.59   0.79    0.43    0.93       60%
  big    core  ovr                 0.73   2.18    0.65    2.47       21%
  big    ext   jumpShot            0.74   0.87    0.57    1.11       52%
  big    ext   finishing           0.72   0.74    0.59    0.88       65%
  big    ext   rebounding          0.63   1.00    0.43    1.22       45%
  big    ext   playmaking          0.72   0.87    0.54    1.08       60%
  big    ext   interiorDefense     0.59   1.20    0.39    1.43       40%
  big    ext   speed               0.66   0.98    0.55    1.11       56%
  big    ext   bounce              0.51   1.13    0.36    1.29       51%
  big    ext   size                0.54   0.83    0.50    0.86       65%
  big    ext   basketballIQ        0.72   0.77    0.56    0.96       58%
  big    ext   clutch              0.62   0.77    0.42    0.95       58%
  big    ext   ovr                 0.79   1.97    0.71    2.29       23%

ERA SHAPE (legend rating minus model at the legend's peak, overall level removed, shrunk; the era part = each row minus the newest row, applied at 70% to non-legends)
  guard peak in   n   jumpS finis passi handl perim speed bounc  size baske clutc
  guard 1952-1972  9   +1.2  -1.0  -0.4  +0.2  -0.1  -0.8  -0.8  -0.2  +0.9  +0.8
  guard 1973-1984 17   +1.8  -0.5  -1.0  -0.2  -1.1  -0.7  -1.0  +0.3  +0.6  +0.8
  guard 1985-1996 29   +1.4  -0.6  -0.9  -0.2  -0.4  -0.6  -0.3  +0.1  +0.6  +0.8
  guard 1997-2008 39   +1.0  -0.6  -0.9  -0.0  -0.2  -0.3  -0.7  +0.2  +0.4  +0.9
  guard 2009-2027 50   +0.3  -0.4  -0.4  +0.3  +0.1  -0.2  -0.7  -0.1  +0.4  +0.7
  big   peak in   n   jumpS finis rebou playm inter speed bounc  size baske clutc
  big   1952-1972  9   +0.9  -0.6  +0.4  -1.5  -0.1  -0.9  -0.1  +0.4  +0.5  +1.3
  big   1973-1984 16   +2.2  +0.1  +0.6  -1.8  -0.6  -1.3  -1.3  +0.2  +0.7  +1.0
  big   1985-1996 26   +1.7  -0.4  +0.3  -1.6  -0.4  -0.3  -0.3  +0.2  +0.4  +0.4
  big   1997-2008 27   +2.5  -0.4  +0.4  -1.1  -0.7  -1.3  -1.0  +0.4  +0.6  +0.7
  big   2009-2027 30   +1.5  -0.2  +0.0  -0.5  -0.4  -1.1  -0.5  +0.5  +0.3  +0.5

LEGEND ANCHOR  (each legend's peak season in the matching stint; grades 0-11)
  legends in the files: 255 entries; anchored: 252 stints for 216 players; no NBA seasons in the dataset: none; not anchored (under 20 games in the stint): Mel Daniels (IND)
  group  attr              MAE before  MAE after
  guard  jumpShot                1.19       0.13
  guard  finishing               1.73       0.37
  guard  passing                 2.11       0.28
  guard  handles                 1.30       0.26
  guard  perimeterDefense        1.77       0.35
  guard  speed                   1.35       0.16
  guard  bounce                  2.04       0.19
  guard  size                    0.68       0.02
  guard  basketballIQ            0.99       0.28
  guard  clutch                  0.94       0.29
  big    jumpShot                2.48       0.21
  big    finishing               0.94       0.41
  big    rebounding              0.87       0.35
  big    playmaking              2.31       0.43
  big    interiorDefense         1.60       0.41
  big    speed                   1.84       0.32
  big    bounce                  1.68       0.30
  big    size                    0.72       0.00
  big    basketballIQ            1.16       0.40
  big    clutch                  1.04       0.38
  all attrs: MAE before 1.43 -> after 0.27; within one grade before 60% -> after 94%
  overall: MAE before 3.51 -> after 1.26
  biggest overall disagreements before anchoring (legend file vs model): Dirk Nowitzki DAL 2007: file 86, model 98; Kevin Durant PHX 2023: file 86, model 96; Glen Rice CHA 1997: file 80, model 91; Bernard King NYK 1985: file 85, model 95; Robert Parish BOS 1982: file 84, model 93; Mark Price CLE 1993: file 83, model 92; Peja Stojakovic SAC 2004: file 82, model 91; Gus Williams OKC 1982: file 84, model 93; Sam Cassell MIN 2004: file 83, model 92; David Thompson DEN 1978: file 86, model 95; Kevin Durant OKC 2014: file 89, model 97; Alex English DEN 1983: file 83, model 92
  stints matched by years only or loosely: Baron Davis (LAC, years only), Bob McAdoo (LAC, years only)

WROTE src/data/eras/nba-60s.json  664 KB  players 1382  season rows 6155

WROTE src/data/eras/nba-90s.json  895 KB  players 1793  season rows 9654

AWARD LIFTS  (seasons raised after everything else so the MVP is in the top 3 and the All-NBA first team in the top 12; windows only)

CARD PEAKS LIFTED by that season's awards (79): James Harden 2018: card 88 -> 97; Dirk Nowitzki 2007: card 86 -> 96; Derrick Rose 2011: card 88 -> 98; Bob Cousy 1957: card 86 -> 95; Kevin Durant 2014: card 89 -> 98; Allen Iverson 2001: card 88 -> 97; Willis Reed 1970: card 86 -> 95; Karl Malone 1997: card 89 -> 97; Bob Pettit 1959: card 88 -> 96; Jermaine O'Neal 2004: card 85 -> 93; Joakim Noah 2014: card 84 -> 91; Moses Malone 1983: card 90 -> 98; DeAndre Jordan 2016: card 83 -> 90; Stephen Curry 2016: card 91 -> 98; Mark Price 1993: card 83 -> 90; Steve Nash 2006: card 89 -> 96; Charles Barkley 1993: card 91 -> 97; Joel Embiid 2023: card 91 -> 97; Larry Bird 1986: card 92 -> 98; Carmelo Anthony 2013: card 87 -> 93; Gus Williams 1982: card 84 -> 90; Nikola Jokic 2024: card 92 -> 97; Charles Barkley 1990: card 90 -> 95; Moses Malone 1982: card 90 -> 96; Elvin Hayes 1975: card 87 -> 92; Bernard King 1985: card 85 -> 90; Jerry West 1970: card 90 -> 94; Tim Hardaway 1997: card 85 -> 90; Chris Webber 2001: card 88 -> 93; Bob Lanier 1974: card 88 -> 93; Giannis Antetokounmpo 2020: card 93 -> 98; Bill Walton 1978: card 91 -> 95; Shaquille O'Neal 2000: card 94 -> 98; Kawhi Leonard 2017: card 89 -> 93; Alonzo Mourning 2000: card 88 -> 92; Dave Bing 1971: card 86 -> 90; Kevin McHale 1987: card 88 -> 92; Blake Griffin 2014: card 88 -> 92; David Thompson 1978: card 86 -> 90; Billy Cunningham 1971: card 86 -> 90; George Gervin 1978: card 89 -> 92; David Robinson 1995: card 94 -> 97; Julius Erving 1981: card 92 -> 95; Kevin Garnett 2004: card 95 -> 98; Rick Barry 1975: card 88 -> 91; Russell Westbrook 2016: card 89 -> 92; Luka Doncic 2024: card 92 -> 94; Elgin Baylor 1961: card 89 -> 92; Pete Maravich 1976: card 88 -> 90; Clyde Drexler 1992: card 92 -> 94; Shai Gilgeous-Alexander 2025: card 95 -> 97; John Stockton 1995: card 88 -> 90; Paul Westphal 1978: card 86 -> 88; John Havlicek 1971: card 88 -> 90; Gary Payton 2000: card 88 -> 90; Jason Kidd 2001: card 88 -> 90; Bill Russell 1959: card 92 -> 94; Chauncey Billups 2007: card 83 -> 85; Jason Kidd 2003: card 88 -> 90; Marc Gasol 2015: card 89 -> 90; Shaquille O'Neal 1995: card 93 -> 94; Wes Unseld 1971: card 87 -> 88; Gail Goodrich 1973: card 83 -> 85; Kobe Bryant 2007: card 93 -> 94; Chris Paul 2009: card 90 -> 91; Chris Mullin 1990: card 85 -> 86; Kareem Abdul-Jabbar 1977: card 94 -> 95; Kareem Abdul-Jabbar 1972: card 94 -> 95; Dominique Wilkins 1987: card 89 -> 90; Tim Duncan 2004: card 94 -> 95; Nate Thurmond 1973: card 88 -> 88; Tony Parker 2013: card 88 -> 89; Earl Monroe 1970: card 87 -> 87; Patrick Ewing 1990: card 90 -> 91; Magic Johnson 1990: card 95 -> 96; Devin Booker 2023: card 87 -> 88; Damian Lillard 2019: card 87 -> 88; Amar'e Stoudemire 2008: card 87 -> 88; Dwight Howard 2010: card 92 -> 93

CARD PEAKS HELD UNDER the card (11; no All-NBA place that season, or a first/second-year peak): Anthony Davis 2019: card 94 -> 89; Victor Wembanyama 2026: card 94 -> 89; LeBron James 2019: card 95 -> 91; Manu Ginobili 2007: card 91 -> 89; Charles Barkley 1997: card 91 -> 89; Grant Hill 2005: card 90 -> 89; Clyde Drexler 1995: card 92 -> 91; Ja Morant 2023: card 90 -> 89; Tracy McGrady 2005: card 92 -> 91; Tracy McGrady 2000: card 89 -> 89; Bam Adebayo 2021: card 89 -> 89

CARDS: 162 of 252 anchored cards are reached exactly in the peak season; the rest are lifted by that season's awards or held under by the All-NBA ceiling

ROSTER NOTES
  player-seasons kept beyond 13 a club by the rotation rule (top ten by minutes, 500+ minutes for the club, 1,000+ that season, a legend with 300+): 21 in 17 club-seasons
  territorial picks marked pick 0 / round 0, the regular picks renumbered: 1950 Paul Arizin (PHW), 1952 Bill Mlkvy (PHW), 1953 Ernie Beck (PHW), 1953 Walter Dukes (NYK), 1955 Tom Gola (PHW), 1955 Dick Garmaker (MNL), 1956 Tom Heinsohn (BOS), 1958 Guy Rodgers (PHW), 1959 Wilt Chamberlain (PHW), 1959 Bob Ferry (STL), 1960 Oscar Robertson (CIN), 1962 Dave DeBusschere (DET), 1962 Jerry Lucas (CIN), 1963 Tom Thacker (CIN), 1964 Walt Hazzard (LAL), 1964 George Wilson (CIN), 1965 Bill Bradley (NYK), 1965 Bill Buntin (DET), 1965 Gail Goodrich (LAL)
  school names set back to the name at the time (dataset string -> name used: rows): Cal State Long Beach -> Long Beach State: 47; Detroit Mercy -> Detroit: 28; Lamar -> Lamar Tech: 1; Little Rock -> Arkansas-Little Rock: 8; Louisiana -> Southwestern Louisiana: 18; Louisiana-Monroe -> Northeast Louisiana: 11; Loyola Marymount -> Loyola (CA): 5; Manhattan University -> Manhattan: 19; Memphis -> Memphis State: 35; Missouri State -> Southwest Missouri State: 7; NC Central -> North Carolina College: 5; Texas State University -> Southwest Texas State: 5; Texas-El Paso -> Texas Western: 4; UNLV -> Nevada Southern: 5; University of Arkansas at Pine Bluff -> Arkansas AM&N: 5; University of Maryland Eastern Shore -> Maryland State: 5; University of Maryland Eastern Shore -> Maryland-Eastern Shore: 4; University of North Texas -> North Texas: 1; University of North Texas -> North Texas State: 15; University of Southern Colorado -> Southern Colorado: 1; University of Southern Colorado -> Southern Colorado State: 1; University of Texas Rio Grande Valley -> Pan American: 21; West Texas A&M University -> West Texas State: 11
  in the bigs group because the legends file has them there, though the dataset lists them mostly at guard/small forward: Billy Cunningham, Danny Granger, Detlef Schrempf, Jamal Mashburn, James Worthy, Kevin Durant
  seasons moved across groups to give a club five guards / four bigs: 41
    1966 NYK Dave Stallworth -> big
    1966 PHI Chet Walker -> big
    1966 SFW Tom Meschery -> big
    1967 DET Ron Reed -> guard
    1967 PHI Chet Walker -> big
    1967 SFW Fred Hetzel -> big
    1968 BOS Johnny Jones -> big
    1970 CIN Bill Turner -> big
    1970 SDR John Trapp -> big
    1970 SEA Tom Meschery -> big
    1971 LAL Fred Hetzel -> big
    1971 SFW Bill Turner -> big
    1972 CHI Howard Porter -> big
    1972 GSW Bill Turner -> big
    1972 LAL John Trapp -> big
    1973 GSW Joe Ellis -> big
    1974 PHI Steve Mix -> big
    1974 PHO Mike Bantom -> big
    1975 ATL John Drew -> big
    1975 PHO Mike Bantom -> big
    1976 ATL Connie Hawkins -> big
    1976 ATL John Brown -> big
    1978 ATL John Brown -> big
    1978 GSW Sonny Parker -> big
    1979 CLE Campy Russell -> big
    1979 GSW Purvis Short -> big
    1979 IND Mike Bantom -> big
    1979 IND Corky Calhoun -> big
    1979 MIL George Johnson -> big
    1979 NOJ James Hardy -> big
    1979 NYK Toby Knight -> big
    1980 BOS Cedric Maxwell -> big
    1981 IND George Johnson -> big
    1983 BOS Cedric Maxwell -> big
    1984 BOS Cedric Maxwell -> big
    1985 BOS Cedric Maxwell -> big
    1988 HOU Robert Reid -> big
    2009 ORL Rashard Lewis -> big
    2011 NYK Jared Jeffries -> big
    2019 BRK DeMarre Carroll -> big
    2019 CHI Lauri Markkanen -> big
  clubs still short after that: none
```

Reading the legend numbers: "before" is the model with the overall calibration and no knowledge of the card; "after" is
the file as written, measured against the card in the card's peak season (not zero, because that season's awards may
lift it above the card or the All-NBA ceiling may hold it under: both lists are above).

## Validation output (`python3 scripts/eras/nba/validate.py`)

```
STRUCTURE
  60s: 664 KB, seasons 1966-1990, 1382 players, 6155 season rows, 1395 draft rows
  90s: 895 KB, seasons 1996-2020, 1793 players, 9654 season rows, 1478 draft rows
  NAMES OF THE TIME (aka: listed name -> [first season, last season, name then])
    60s  Hakeem Olajuwon        1985-1990 Akeem Olajuwon
    60s  Jamaal Wilkes          1975-1975 Keith Wilkes
    60s  Kareem Abdul-Jabbar    1970-1971 Lew Alcindor
    60s  Walt Hazzard           1973-1974 Mahdi Abdul-Rahman
    60s  World B. Free          1976-1981 Lloyd Free
    60s  Zaid Abdul-Aziz        1969-1976 Don Smith
    90s  Bison Dele             1996-1998 Brian Williams
    90s  Jeff Ayres             2010-2013 Jeff Pendergraph
    90s  Mo Williams            2004-2005 Maurice Williams
    90s  Nenê                   2003-2003 Nenê Hilário
    90s  Ron Artest             2012-2016 Metta World Peace
    90s  Tariq Abdul-Wahad      1998-1998 Olivier Saint-Jean
  1965 draft (class of 1966), first twelve rows: T Bill Bradley; T Bill Buntin; T Gail Goodrich; 1 Fred Hetzel; 2 Rick Barry; 3 Dave Stallworth; 4 Jerry Sloan; 5 Billy Cunningham; 6 Jim Washington; 7 Nate Bowman; 8 Ollie Johnson; 9 Will Frazier
  2020 format.games 72 (clubs played 64: 1 clubs, 65: 4 clubs, 66: 2 clubs, 67: 1 clubs, 71: 2 clubs, 72: 10 clubs, 73: 8 clubs, 74: 1 clubs, 75: 1 clubs)
  team counts per season: 1966:9 1968:12 1971:17 1977:22 1981:23 1989:25 1990:27 1996:29 2004:29 2005:30 2020:30
  games per season: 1966:80 1967:81 1968:82 1990:82 1996:82 1999:50 2012:66 2020:72
  structure checks: ALL PASSED

TOP 10 OVERALL BY SEASON
  1966: Wilt Chamberlain 98, Oscar Robertson 97, Bill Russell 93, Jerry West 92, Jerry Lucas 90, Rick Barry 90, Sam Jones 88, Gus Johnson 87, Walt Bellamy 87, Nate Thurmond 87
  1972: Kareem Abdul-Jabbar 95, Jerry West 93, Wilt Chamberlain 92, John Havlicek 90, Oscar Robertson 90, Walt Frazier 90, Spencer Haywood 90, Lou Hudson 89, Wes Unseld 89, Archie Clark 88
  1980: Kareem Abdul-Jabbar 95, Julius Erving 91, Larry Bird 90, Moses Malone 90, Paul Westphal 90, George Gervin 90, Magic Johnson 88, Dan Roundfield 87, Artis Gilmore 87, Dennis Johnson 87
  1986: Larry Bird 98, Hakeem Olajuwon 95, Magic Johnson 95, Dominique Wilkins 93, Isiah Thomas 91, Michael Jordan 90, Kareem Abdul-Jabbar 90, Moses Malone 89, Kevin McHale 88, Clyde Drexler 88
  1996: Michael Jordan 98, Hakeem Olajuwon 95, David Robinson 94, Scottie Pippen 92, Anfernee Hardaway 92, Shaquille O'Neal 91, Karl Malone 91, Charles Barkley 90, Clyde Drexler 89, Alonzo Mourning 88
  2003: Tim Duncan 96, Kevin Garnett 95, Kobe Bryant 93, Shaquille O'Neal 92, Tracy McGrady 92, Steve Nash 90, Jason Kidd 90, Grant Hill 89, Allen Iverson 88, Paul Pierce 87
  2010: LeBron James 99, Kobe Bryant 93, Dwyane Wade 93, Kevin Durant 93, Dwight Howard 92, Tim Duncan 91, Pau Gasol 89, Chris Paul 89, Steve Nash 89, Brandon Roy 89
  2016: Stephen Curry 98, LeBron James 95, Kawhi Leonard 93, Russell Westbrook 92, Kevin Durant 91, DeAndre Jordan 90, Paul Millsap 89, Kyrie Irving 89, James Harden 89, Paul George 89

MVP CHECK  (every season: the real MVP must be in the top 3 by overall, the real All-NBA first team inside the top 12)
  50 seasons: MVP ranked first in 41, second in 9, third in 0, lower in 0
  MVP misses: none
  All-NBA first team misses: none
  1966  MVP Wilt Chamberlain       98 | top 5: Wilt Chamberlain 98, Oscar Robertson 97, Bill Russell 93, Jerry West 92, Jerry Lucas 90
  1967  MVP Wilt Chamberlain       98 | top 5: Wilt Chamberlain 98, Oscar Robertson 97, Bill Russell 92, Nate Thurmond 91, Elgin Baylor 90
  1968  MVP Wilt Chamberlain       96 | top 5: Oscar Robertson 97, Wilt Chamberlain 96, Lenny Wilkens 92, Jerry Lucas 90, Dave Bing 90
  1969  MVP Wes Unseld             95 | top 5: Oscar Robertson 97, Wes Unseld 95, Willis Reed 91, Billy Cunningham 91, Earl Monroe 90
  1970  MVP Willis Reed            95 | top 5: Willis Reed 95, Jerry West 94, Oscar Robertson 93, Kareem Abdul-Jabbar 91, Walt Frazier 90
  1971  MVP Kareem Abdul-Jabbar    97 | top 5: Kareem Abdul-Jabbar 97, Oscar Robertson 92, Jerry West 91, John Havlicek 90, Dave Bing 90
  1972  MVP Kareem Abdul-Jabbar    95 | top 5: Kareem Abdul-Jabbar 95, Jerry West 93, Wilt Chamberlain 92, John Havlicek 90, Oscar Robertson 90
  1973  MVP Dave Cowens            95 | top 5: Dave Cowens 95, Kareem Abdul-Jabbar 94, Tiny Archibald 92, John Havlicek 90, Wilt Chamberlain 90
  1974  MVP Kareem Abdul-Jabbar    95 | top 5: Kareem Abdul-Jabbar 95, Bob Lanier 93, Pete Maravich 90, John Havlicek 90, Rick Barry 90
  1975  MVP Bob McAdoo             95 | top 5: Bob McAdoo 95, Dave Cowens 92, Elvin Hayes 92, Rick Barry 91, Tiny Archibald 90
  1976  MVP Kareem Abdul-Jabbar    95 | top 5: Kareem Abdul-Jabbar 95, Dave Cowens 93, Bob McAdoo 93, Rick Barry 90, Tiny Archibald 90
  1977  MVP Kareem Abdul-Jabbar    95 | top 5: Kareem Abdul-Jabbar 95, Bill Walton 91, David Thompson 90, Pete Maravich 90, Bob McAdoo 90
  1978  MVP Bill Walton            95 | top 5: Bill Walton 95, Kareem Abdul-Jabbar 93, George Gervin 92, David Thompson 90, Truck Robinson 90
  1979  MVP Moses Malone           95 | top 5: Moses Malone 95, Kareem Abdul-Jabbar 92, Marques Johnson 90, Paul Westphal 90, George Gervin 90
  1980  MVP Kareem Abdul-Jabbar    95 | top 5: Kareem Abdul-Jabbar 95, Julius Erving 91, Larry Bird 90, Moses Malone 90, Paul Westphal 90
  1981  MVP Julius Erving          95 | top 5: Julius Erving 95, Larry Bird 94, Moses Malone 92, Kareem Abdul-Jabbar 92, Magic Johnson 90
  1982  MVP Moses Malone           95 | top 5: Moses Malone 95, Larry Bird 94, Magic Johnson 93, Julius Erving 92, Marques Johnson 90
  1983  MVP Moses Malone           98 | top 5: Moses Malone 98, Magic Johnson 94, Larry Bird 93, Sidney Moncrief 92, Julius Erving 92
  1984  MVP Larry Bird             97 | top 5: Larry Bird 97, Magic Johnson 94, Bernard King 93, Isiah Thomas 91, Moses Malone 91
  1985  MVP Larry Bird             97 | top 5: Larry Bird 97, Magic Johnson 94, Kareem Abdul-Jabbar 92, Moses Malone 92, Isiah Thomas 91
  1986  MVP Larry Bird             98 | top 5: Larry Bird 98, Hakeem Olajuwon 95, Magic Johnson 95, Dominique Wilkins 93, Isiah Thomas 91
  1987  MVP Magic Johnson          98 | top 5: Magic Johnson 98, Hakeem Olajuwon 96, Larry Bird 95, Michael Jordan 95, Kevin McHale 92
  1988  MVP Michael Jordan         98 | top 5: Michael Jordan 98, Larry Bird 95, Hakeem Olajuwon 95, Magic Johnson 95, Clyde Drexler 92
  1989  MVP Magic Johnson          96 | top 5: Michael Jordan 98, Hakeem Olajuwon 96, Magic Johnson 96, Karl Malone 92, Charles Barkley 91
  1990  MVP Magic Johnson          95 | top 5: Michael Jordan 98, Magic Johnson 95, Charles Barkley 95, Hakeem Olajuwon 93, Patrick Ewing 91
  1996  MVP Michael Jordan         98 | top 5: Michael Jordan 98, Hakeem Olajuwon 95, David Robinson 94, Scottie Pippen 92, Anfernee Hardaway 92
  1997  MVP Karl Malone            97 | top 5: Karl Malone 97, Michael Jordan 96, Hakeem Olajuwon 94, Grant Hill 92, Scottie Pippen 91
  1998  MVP Michael Jordan         97 | top 5: Michael Jordan 97, Karl Malone 95, Grant Hill 93, Shaquille O'Neal 92, Gary Payton 92
  1999  MVP Karl Malone            95 | top 5: Alonzo Mourning 95, Karl Malone 95, Tim Duncan 94, Grant Hill 93, Shaquille O'Neal 93
  2000  MVP Shaquille O'Neal       98 | top 5: Shaquille O'Neal 98, Grant Hill 93, Kevin Garnett 92, Tim Duncan 92, Alonzo Mourning 91
  2001  MVP Allen Iverson          98 | top 5: Allen Iverson 98, Shaquille O'Neal 94, Tim Duncan 94, Kobe Bryant 92, Chris Webber 92
  2002  MVP Tim Duncan             96 | top 5: Jason Kidd 96, Tim Duncan 96, Shaquille O'Neal 94, Kobe Bryant 92, Kevin Garnett 92
  2003  MVP Tim Duncan             96 | top 5: Tim Duncan 96, Kevin Garnett 95, Kobe Bryant 93, Shaquille O'Neal 92, Tracy McGrady 92
  2004  MVP Kevin Garnett          98 | top 5: Kevin Garnett 98, Tim Duncan 95, Kobe Bryant 93, Jermaine O'Neal 92, Tracy McGrady 92
  2005  MVP Steve Nash             96 | top 5: Shaquille O'Neal 97, Steve Nash 96, Kevin Garnett 93, Tim Duncan 93, Dirk Nowitzki 92
  2006  MVP Steve Nash             96 | top 5: Steve Nash 96, LeBron James 94, Dirk Nowitzki 93, Kobe Bryant 93, Chauncey Billups 92
  2007  MVP Dirk Nowitzki          95 | top 5: Steve Nash 96, Dirk Nowitzki 95, LeBron James 93, Kobe Bryant 93, Tim Duncan 92
  2008  MVP Kobe Bryant            96 | top 5: LeBron James 97, Kobe Bryant 96, Chris Paul 96, Kevin Garnett 95, Yao Ming 91
  2009  MVP LeBron James           99 | top 5: LeBron James 99, Kobe Bryant 94, Dwyane Wade 94, Dwight Howard 92, Chris Paul 91
  2010  MVP LeBron James           99 | top 5: LeBron James 99, Kobe Bryant 93, Dwyane Wade 93, Kevin Durant 93, Dwight Howard 92
  2011  MVP Derrick Rose           98 | top 5: LeBron James 99, Derrick Rose 98, Dwight Howard 94, Dwyane Wade 93, Kobe Bryant 92
  2012  MVP LeBron James           99 | top 5: LeBron James 99, Kevin Durant 95, Chris Paul 92, Kobe Bryant 91, Dwyane Wade 91
  2013  MVP LeBron James           99 | top 5: LeBron James 99, Kevin Durant 94, Carmelo Anthony 93, Chris Paul 90, Kobe Bryant 90
  2014  MVP Kevin Durant           98 | top 5: LeBron James 99, Kevin Durant 98, Blake Griffin 92, Joakim Noah 91, Stephen Curry 90
  2015  MVP Stephen Curry          97 | top 5: Stephen Curry 97, LeBron James 96, James Harden 95, Anthony Davis 92, Russell Westbrook 91
  2016  MVP Stephen Curry          98 | top 5: Stephen Curry 98, LeBron James 95, Kawhi Leonard 93, Russell Westbrook 92, Kevin Durant 91
  2017  MVP Russell Westbrook      97 | top 5: Russell Westbrook 97, LeBron James 95, James Harden 95, Kawhi Leonard 93, Stephen Curry 92
  2018  MVP James Harden           97 | top 5: James Harden 97, LeBron James 96, Anthony Davis 94, Giannis Antetokounmpo 91, Kevin Durant 90
  2019  MVP Giannis Antetokounmpo  98 | top 5: Giannis Antetokounmpo 98, James Harden 96, Kawhi Leonard 93, Paul George 92, Kyrie Irving 91
  2020  MVP Giannis Antetokounmpo  98 | top 5: Giannis Antetokounmpo 98, LeBron James 95, Kawhi Leonard 93, Anthony Davis 93, James Harden 92

NO. 1 PICKS  (draft year, player: first-season overall -> best season overall in this file)
  1965 Fred Hetzel: 76 (1966) -> 82 (1968);  1966 Cazzie Russell: 78 (1967) -> 84 (1974);  1967 Jimmy Walker: 77 (1968) -> 82 (1972);  1968 Elvin Hayes: 81 (1969) -> 92 (1975)
  1969 Kareem Abdul-Jabbar: 91 (1970) -> 97 (1971);  1970 Bob Lanier: 83 (1971) -> 93 (1974);  1971 Austin Carr: 77 (1972) -> 83 (1974);  1972 LaRue Martin: 72 (1973) -> 72 (1973)
  1973 Doug Collins: 77 (1974) -> 83 (1977);  1974 Bill Walton: 86 (1975) -> 95 (1978);  1975 David Thompson: 90 (1977) -> 90 (1977);  1976 John Lucas: 78 (1977) -> 80 (1987)
  1977 Kent Benson: 76 (1978) -> 81 (1981);  1978 Mychal Thompson: 80 (1979) -> 83 (1982);  1979 Magic Johnson: 88 (1980) -> 98 (1987);  1980 Joe Barry Carroll: 81 (1981) -> 83 (1983)
  1981 Mark Aguirre: 83 (1982) -> 87 (1984);  1982 James Worthy: 79 (1983) -> 85 (1986);  1983 Ralph Sampson: 84 (1984) -> 87 (1985);  1984 Hakeem Olajuwon: 90 (1985) -> 96 (1987)
  1985 Patrick Ewing: 84 (1986) -> 91 (1990);  1986 Brad Daugherty: 78 (1987) -> 81 (1989);  1987 David Robinson: 89 (1990) -> 89 (1990);  1988 Danny Manning: 78 (1989) -> 78 (1989)
  1989 Pervis Ellison: 77 (1990) -> 77 (1990)
  1995 Joe Smith: 81 (1996) -> 81 (1996);  1996 Allen Iverson: 84 (1997) -> 98 (2001);  1997 Tim Duncan: 90 (1998) -> 96 (2002);  1998 Michael Olowokandi: 76 (1999) -> 83 (2003)
  1999 Elton Brand: 79 (2000) -> 85 (2006);  2000 Kenyon Martin: 76 (2001) -> 83 (2004);  2001 Kwame Brown: 70 (2002) -> 79 (2004);  2002 Yao Ming: 85 (2003) -> 91 (2006)
  2003 LeBron James: 85 (2004) -> 99 (2009);  2004 Dwight Howard: 81 (2005) -> 94 (2011);  2005 Andrew Bogut: 79 (2006) -> 83 (2010);  2006 Andrea Bargnani: 77 (2007) -> 82 (2011)
  2007 Greg Oden: 79 (2009) -> 80 (2010);  2008 Derrick Rose: 84 (2009) -> 98 (2011);  2009 Blake Griffin: 83 (2011) -> 92 (2014);  2010 John Wall: 81 (2011) -> 88 (2014)
  2011 Kyrie Irving: 83 (2012) -> 91 (2019);  2012 Anthony Davis: 85 (2013) -> 94 (2018);  2013 Anthony Bennett: 67 (2014) -> 67 (2014);  2014 Andrew Wiggins: 79 (2015) -> 83 (2017)
  2015 Karl-Anthony Towns: 81 (2016) -> 87 (2019);  2016 Ben Simmons: 84 (2018) -> 87 (2020);  2017 Markelle Fultz: 77 (2019) -> 77 (2019);  2018 Deandre Ayton: 79 (2019) -> 80 (2020)
  2019 Zion Williamson: 79 (2020) -> 79 (2020)

OVERALL DISTRIBUTION  (share of the rostered players in each band; up to 13 a club)
                           90+  85-89 80-84 75-79 70-74   <70
  the game today          4.5%  7.0% 21.3% 35.1% 31.8%  0.3%   90+ per club 0.60   (n 399, median 77)
    today, guards        best [96, 95, 95, 94, 93, 91, 91, 90, 90, 90, 90, 90]
    today, bigs          best [98, 97, 94, 91, 91, 89, 89, 88, 86, 85, 85, 85]
  1966                    5.6%  7.4% 25.0% 46.3% 13.0%  2.8%   90+ per club 0.67   (n 108, median 78; starters median 81, range 76-98; bench median 76)
  1970                    4.1%  8.8% 18.1% 38.0% 27.5%  3.5%   90+ per club 0.50   (n 171, median 77; starters median 81, range 75-95; bench median 74)
  1975                    3.1%  7.5% 18.9% 35.7% 27.3%  7.5%   90+ per club 0.39   (n 227, median 77; starters median 81, range 69-95; bench median 74)
  1980                    2.2%  6.2% 20.3% 38.8% 25.7%  6.9%   90+ per club 0.27   (n 276, median 77; starters median 80, range 70-95; bench median 75)
  1985                    2.7%  6.4% 20.0% 42.7% 20.0%  8.1%   90+ per club 0.35   (n 295, median 77; starters median 81, range 70-97; bench median 75)
  1990                    2.0%  4.3% 20.9% 49.0% 13.8% 10.0%   90+ per club 0.26   (n 349, median 77; starters median 80, range 69-98; bench median 76)
  1996                    2.1%  5.8% 20.4% 34.5% 23.1% 14.1%   90+ per club 0.28   (n 377, median 76; starters median 81, range 70-98; bench median 74)
  2000                    2.7%  4.3% 16.8% 38.3% 26.1% 12.0%   90+ per club 0.34   (n 376, median 76; starters median 80, range 69-98; bench median 74)
  2005                    2.3%  6.2% 15.2% 37.8% 27.2% 11.3%   90+ per club 0.30   (n 389, median 76; starters median 80, range 66-97; bench median 74)
  2010                    1.5%  6.4% 19.3% 38.8% 25.4%  8.5%   90+ per club 0.20   (n 389, median 76; starters median 81, range 73-99; bench median 74)
  2015                    1.5%  5.6% 20.3% 36.2% 26.9%  9.5%   90+ per club 0.20   (n 390, median 76; starters median 80, range 68-97; bench median 74)
  2020                    1.5%  5.4% 15.1% 32.6% 36.7%  8.7%   90+ per club 0.20   (n 390, median 75; starters median 79, range 66-98; bench median 73)

WHAT THE CAREER SIM READS  (career.js fit(): a club's best three guards, best two bigs, next four; league medians. The sim is tuned to 83 / 80.5 / 75.5)
  the game today   83.7 / 81.5 / 76.8   (best club 91.0 / 94.5, worst 78.0 / 77.0)
  1966             81.0 / 84.0 / 78.0   (best club 85.7 / 90.0, worst 79.0 / 81.0)
  1970             82.3 / 84.0 / 76.2   (best club 85.7 / 90.0, worst 78.7 / 76.0)
  1975             81.7 / 83.0 / 75.8   (best club 86.0 / 90.0, worst 79.7 / 76.5)
  1980             81.3 / 81.0 / 76.0   (best club 84.3 / 87.0, worst 78.3 / 76.0)
  1985             83.0 / 81.0 / 76.5   (best club 86.7 / 88.5, worst 76.7 / 74.5)
  1990             81.7 / 80.5 / 77.0   (best club 86.7 / 88.0, worst 78.7 / 75.5)
  1996             81.3 / 81.5 / 76.0   (best club 91.7 / 88.5, worst 78.3 / 76.0)
  2000             80.7 / 80.0 / 75.8   (best club 86.0 / 91.0, worst 77.3 / 74.5)
  2005             81.7 / 80.0 / 75.8   (best club 87.7 / 89.0, worst 76.3 / 73.5)
  2010             81.7 / 81.5 / 76.2   (best club 85.7 / 87.0, worst 77.0 / 77.0)
  2015             81.0 / 81.5 / 76.0   (best club 88.3 / 87.5, worst 78.3 / 75.0)
  2020             81.0 / 80.5 / 75.0   (best club 87.3 / 86.5, worst 76.0 / 76.0)

LEAGUE-AVERAGE JUMP SHOT BY SEASON  (starters only / everyone; guards group and bigs group)
  1966  guards 4.67 / 3.84   bigs 2.83 / 2.23   all 3.19      (size: guards 4.66 bigs 6.00; bigs rebounding 6.66, finishing 6.18, interior D 6.27)
  1969  guards 4.50 / 3.70   bigs 3.00 / 2.13   all 3.05      (size: guards 4.96 bigs 6.23; bigs rebounding 6.23, finishing 5.71, interior D 5.64)
  1972  guards 4.76 / 3.94   bigs 3.18 / 2.36   all 3.30      (size: guards 4.86 bigs 6.35; bigs rebounding 6.21, finishing 5.59, interior D 5.26)
  1975  guards 4.89 / 4.14   bigs 3.42 / 2.62   all 3.56      (size: guards 5.14 bigs 6.34; bigs rebounding 6.33, finishing 5.45, interior D 5.31)
  1978  guards 4.95 / 4.24   bigs 3.66 / 2.94   all 3.75      (size: guards 5.20 bigs 6.64; bigs rebounding 6.40, finishing 5.88, interior D 5.37)
  1981  guards 4.49 / 3.94   bigs 3.20 / 2.69   all 3.47      (size: guards 5.37 bigs 6.77; bigs rebounding 6.43, finishing 5.66, interior D 5.41)
  1984  guards 4.81 / 4.05   bigs 3.15 / 2.43   all 3.38      (size: guards 5.49 bigs 6.86; bigs rebounding 5.82, finishing 5.01, interior D 4.89)
  1987  guards 5.13 / 4.40   bigs 3.37 / 2.44   all 3.58      (size: guards 5.46 bigs 7.18; bigs rebounding 5.91, finishing 5.14, interior D 5.02)
  1990  guards 5.11 / 4.61   bigs 3.41 / 2.36   all 3.66      (size: guards 5.43 bigs 7.03; bigs rebounding 5.81, finishing 4.93, interior D 4.90)
  1996  guards 5.62 / 4.84   bigs 3.16 / 2.28   all 3.71      (size: guards 5.43 bigs 7.01; bigs rebounding 5.83, finishing 4.73, interior D 5.16)
  1999  guards 5.71 / 5.10   bigs 3.72 / 2.85   all 4.10      (size: guards 5.29 bigs 7.02; bigs rebounding 5.73, finishing 4.94, interior D 4.79)
  2002  guards 5.91 / 5.04   bigs 3.79 / 2.93   all 4.13      (size: guards 5.46 bigs 7.14; bigs rebounding 5.51, finishing 4.56, interior D 4.53)
  2005  guards 5.84 / 5.02   bigs 3.57 / 2.91   all 4.14      (size: guards 5.65 bigs 7.21; bigs rebounding 5.80, finishing 4.65, interior D 4.77)
  2008  guards 6.01 / 5.19   bigs 3.72 / 2.85   all 4.25      (size: guards 5.46 bigs 7.12; bigs rebounding 5.73, finishing 4.72, interior D 4.99)
  2011  guards 5.99 / 5.16   bigs 4.03 / 2.93   all 4.20      (size: guards 5.48 bigs 7.02; bigs rebounding 5.72, finishing 5.05, interior D 4.78)
  2014  guards 5.87 / 5.08   bigs 4.07 / 3.05   all 4.21      (size: guards 5.09 bigs 6.99; bigs rebounding 5.85, finishing 5.28, interior D 5.05)
  2017  guards 6.01 / 5.22   bigs 4.25 / 3.38   all 4.49      (size: guards 5.14 bigs 7.05; bigs rebounding 5.83, finishing 5.33, interior D 4.85)
  2020  guards 6.02 / 5.28   bigs 4.25 / 3.46   all 4.67      (size: guards 5.29 bigs 6.96; bigs rebounding 5.78, finishing 5.10, interior D 4.83)
  the game today: guards 5.70, bigs 3.79, all 5.10
  best jump shots, 1966: Oscar Robertson 8, Jerry West 8, Rick Barry 8, Hal Greer 7, John Havlicek 6, Sam Jones 6, Billy Cunningham 6, Adrian Smith 5
  best jump shots, 1972: Jerry West 8, Walt Frazier 8, Pete Maravich 7, John Havlicek 7, Gail Goodrich 7, Earl Monroe 7, Lou Hudson 6, Archie Clark 6
  best jump shots, 1996: Jeff Hornacek 11, Michael Jordan 10, Reggie Miller 10, Steve Kerr 9, Allan Houston 9, Joe Dumars 9, Chris Mullin 9, Mitch Richmond 9
  best jump shots, 2016: Stephen Curry 11, Klay Thompson 10, Paul George 10, Kevin Durant 10, Isaiah Thomas 9, Dirk Nowitzki 9, Chris Paul 9, JJ Redick 9

CAREER ARCS  (season age team pos overall | the attrs that should move)
  Kareem Abdul-Jabbar (60s file)   finish speed bounce basket
    1970 22 MIL C 91 | 10 5 7 9    1971 23 MIL C 97 | 11 5 8 11    1972 24 MIL C 95 | 11 5 7 10    1973 25 MIL C 94 | 11 5 7 10
    1974 26 MIL C 95 | 11 4 7 11    1975 27 MIL C 90 | 9 4 6 9    1976 28 LAL C 95 | 11 5 7 11    1977 29 LAL C 95 | 11 4 7 11
    1978 30 LAL C 93 | 11 4 7 11    1979 31 LAL C 92 | 10 3 6 11    1980 32 LAL C 95 | 11 4 7 11    1981 33 LAL C 92 | 10 3 7 11
    1982 34 LAL C 89 | 9 2 6 11    1983 35 LAL C 89 | 9 2 7 10    1984 36 LAL C 90 | 9 3 7 11    1985 37 LAL C 92 | 10 3 7 11
    1986 38 LAL C 90 | 10 3 7 11    1987 39 LAL C 84 | 8 1 5 10    1988 40 LAL C 81 | 6 0 4 9    1989 41 LAL C 76 | 5 0 3 9
  Larry Bird (60s file)   jumpSh passin speed basket
    1980 23 BOS SF 90 | 9 9 3 10    1981 24 BOS SF 94 | 9 11 4 11    1982 25 BOS SF 94 | 9 11 5 10    1983 26 BOS SF 93 | 9 11 4 10
    1984 27 BOS SF 97 | 9 11 5 11    1985 28 BOS SF 97 | 10 11 5 11    1986 29 BOS SF 98 | 11 11 5 11    1987 30 BOS SF 95 | 11 11 3 11
    1988 31 BOS SF 95 | 11 11 4 11    1989 32 BOS SF 88 | 9 9 2 11    1990 33 BOS SF 89 | 9 10 2 11
  Magic Johnson (60s file)   passin jumpSh speed basket
    1980 20 LAL SG 88 | 9 3 8 7    1981 21 LAL SG 90 | 9 3 9 8    1982 22 LAL SG 93 | 10 4 9 9    1983 23 LAL SG 94 | 11 4 9 9
    1984 24 LAL PG 94 | 11 4 9 9    1985 25 LAL PG 94 | 11 4 9 9    1986 26 LAL PG 95 | 11 4 9 10    1987 27 LAL PG 98 | 11 4 10 11
    1988 28 LAL PG 95 | 11 4 9 10    1989 29 LAL PG 96 | 11 5 8 11    1990 30 LAL PG 95 | 11 5 8 11
  Magic Johnson (90s file)   passin jumpSh speed basket
    1996 36 LAL SF 87 | 10 3 6 10
  Michael Jordan (60s file)   jumpSh finish speed bounce basket
    1985 21 CHI SG 90 | 8 9 9 10 7    1986 22 CHI SG 90 | 8 9 9 10 7    1987 23 CHI SG 95 | 8 10 10 11 9    1988 24 CHI SG 98 | 9 11 10 11 10
    1989 25 CHI SG 98 | 10 11 9 10 11    1990 26 CHI SG 98 | 10 11 8 10 11
  Michael Jordan (90s file)   jumpSh finish speed bounce basket
    1996 32 CHI SG 98 | 10 10 9 10 11    1997 33 CHI SG 96 | 10 10 8 10 11    1998 34 CHI SG 97 | 10 10 9 10 11    2002 38 WAS SF 87 | 7 7 6 6 10
    2003 39 WAS SF 86 | 8 6 5 6 10
  Kobe Bryant (90s file)   jumpSh finish speed bounce basket
    1997 18 LAL SF 79 | 6 6 6 7 5    1998 19 LAL SF 83 | 6 8 7 8 6    1999 20 LAL SG 88 | 7 9 8 9 7    2000 21 LAL SG 89 | 7 10 8 9 7
    2001 22 LAL SG 92 | 8 10 9 9 8    2002 23 LAL SG 92 | 8 10 9 10 8    2003 24 LAL SG 93 | 9 10 8 9 9    2004 25 LAL SG 93 | 8 10 9 9 9
    2005 26 LAL SG 91 | 8 10 8 9 8    2006 27 LAL SG 93 | 9 10 8 9 9    2007 28 LAL SG 93 | 9 11 8 9 9    2008 29 LAL SG 96 | 9 11 9 10 10
    2009 30 LAL SG 94 | 9 10 8 9 10    2010 31 LAL SG 93 | 8 10 8 9 10    2011 32 LAL SG 92 | 8 10 8 9 9    2012 33 LAL SG 91 | 8 10 8 8 9
    2013 34 LAL SG 90 | 8 9 7 8 9    2015 36 LAL SG 85 | 7 7 7 8 8    2016 37 LAL SF 84 | 7 6 7 8 8
  Tim Duncan (90s file)   finish interi speed bounce basket
    1998 21 SAS PF 90 | 9 10 3 6 10    1999 22 SAS PF 94 | 10 11 4 6 11    2000 23 SAS PF 92 | 10 10 4 5 10    2001 24 SAS PF 94 | 10 11 4 6 11
    2002 25 SAS PF 96 | 11 11 4 6 11    2003 26 SAS PF 96 | 11 11 4 6 11    2004 27 SAS PF 95 | 11 11 4 6 11    2005 28 SAS PF 93 | 10 11 3 5 11
    2006 29 SAS PF 92 | 9 10 3 5 10    2007 30 SAS C 92 | 9 10 3 5 11    2008 31 SAS C 91 | 9 10 2 5 11    2009 32 SAS C 91 | 9 10 2 4 11
    2010 33 SAS C 91 | 9 10 2 4 11    2011 34 SAS C 89 | 8 10 1 4 11    2012 35 SAS C 88 | 8 9 1 4 11    2013 36 SAS C 90 | 8 10 2 4 11
    2014 37 SAS C 88 | 8 9 1 3 11    2015 38 SAS C 85 | 7 8 0 2 11    2016 39 SAS C 81 | 5 7 0 1 10
  LeBron James (90s file)   jumpSh finish speed bounce basket
    2004 19 CLE SG 85 | 4 7 9 9 7    2005 20 CLE SF 91 | 5 9 10 9 8    2006 21 CLE SF 94 | 6 10 10 9 9    2007 22 CLE SF 93 | 5 10 10 10 9
    2008 23 CLE SF 97 | 6 11 10 10 10    2009 24 CLE SF 99 | 7 11 10 10 11    2010 25 CLE SF 99 | 7 11 10 10 11    2011 26 MIA SF 99 | 6 11 11 11 10
    2012 27 MIA SF 99 | 6 11 11 11 10    2013 28 MIA SF 99 | 7 11 11 11 10    2014 29 MIA SF 99 | 7 11 11 10 10    2015 30 CLE SF 96 | 7 10 9 9 10
    2016 31 CLE SF 95 | 6 10 9 9 10    2017 32 CLE SF 95 | 7 10 8 8 11    2018 33 CLE SF 96 | 7 10 8 8 11    2019 34 LAL SF 91 | 5 10 7 7 10
    2020 35 LAL PG 95 | 6 11 8 8 11
  Stephen Curry (90s file)   jumpSh handle speed basket
    2010 21 GSW PG 79 | 8 8 6 6    2011 22 GSW PG 83 | 9 8 7 7    2012 23 GSW PG 85 | 9 9 7 8    2013 24 GSW PG 86 | 9 9 7 8
    2014 25 GSW PG 90 | 10 10 7 10    2015 26 GSW PG 97 | 11 11 9 11    2016 27 GSW PG 98 | 11 11 9 11    2017 28 GSW PG 92 | 11 10 8 10
    2018 29 GSW PG 90 | 11 10 7 10    2019 30 GSW PG 90 | 11 10 7 10    2020 31 GSW PG 87 | 10 9 7 9
  Kevin Durant (90s file)   jumpSh finish speed basket
    2008 19 SEA PF 80 | 7 7 7 4    2009 20 OKC PF 86 | 9 9 8 6    2010 21 OKC PF 93 | 10 11 8 9    2011 22 OKC PF 90 | 9 10 8 8
    2012 23 OKC PF 95 | 11 11 9 10    2013 24 OKC PF 94 | 11 11 9 10    2014 25 OKC PF 98 | 11 11 10 11    2015 26 OKC PF 89 | 10 10 7 8
    2016 27 OKC PF 91 | 10 10 7 9    2017 28 GSW PF 90 | 10 9 7 9    2018 29 GSW PF 90 | 10 9 7 9    2019 30 GSW PF 90 | 11 10 8 8
  Dirk Nowitzki (90s file)   jumpSh finish speed basket
    1999 20 DAL PF 73 | 7 5 1 5    2000 21 DAL PF 79 | 9 7 3 7    2001 22 DAL PF 84 | 10 9 4 8    2002 23 DAL C 86 | 10 9 5 9
    2003 24 DAL PF 87 | 10 10 5 9    2004 25 DAL C 87 | 9 10 5 9    2005 26 DAL PF 92 | 10 11 6 10    2006 27 DAL PF 93 | 11 11 6 11
    2007 28 DAL PF 95 | 11 11 6 11    2008 29 DAL PF 87 | 9 9 4 10    2009 30 DAL PF 90 | 9 10 5 10    2010 31 DAL PF 85 | 9 9 4 9
    2011 32 DAL PF 85 | 9 9 4 9    2012 33 DAL PF 83 | 9 8 3 9    2013 34 DAL PF 83 | 9 8 4 9    2014 35 DAL PF 84 | 10 8 4 9
    2015 36 DAL PF 83 | 9 8 3 9    2016 37 DAL PF 80 | 9 6 2 8    2017 38 DAL PF 79 | 9 6 1 8    2018 39 DAL C 77 | 10 5 0 8
    2019 40 DAL PF 75 | 9 4 0 8

OLD MEN  (every player rated 88+ at age 35 or older, with his whole arc in that file: season age overall)
  Kareem Abdul-Jabbar (60s): 70 22 91, 71 23 97, 72 24 95, 73 25 94, 74 26 95, 75 27 90, 76 28 95, 77 29 95, 78 30 93, 79 31 92, 80 32 95, 81 33 92, 82 34 89, 83 35 89, 84 36 90, 85 37 92, 86 38 90, 87 39 84, 88 40 81, 89 41 76
  Wilt Chamberlain (60s): 66 29 98, 67 30 98, 68 31 96, 69 32 90, 70 33 86, 71 34 90, 72 35 92, 73 36 90
  Clyde Drexler (90s): 96 33 89, 97 34 89, 98 35 89
  David Robinson (90s): 96 30 94, 97 31 89, 98 32 91, 99 33 89, 0 34 90, 1 35 88, 2 36 86, 3 37 84
  Hakeem Olajuwon (90s): 96 33 95, 97 34 94, 98 35 89, 99 36 88, 0 37 83, 1 38 81, 2 39 78
  Karl Malone (90s): 96 32 91, 97 33 97, 98 34 95, 99 35 95, 0 36 91, 1 37 89, 2 38 86, 3 39 85, 4 40 81
  LeBron James (90s): 4 19 85, 5 20 91, 6 21 94, 7 22 93, 8 23 97, 9 24 99, 10 25 99, 11 26 99, 12 27 99, 13 28 99, 14 29 99, 15 30 96, 16 31 95, 17 32 95, 18 33 96, 19 34 91, 20 35 95
  Steve Nash (90s): 97 22 78, 98 23 82, 99 24 82, 0 25 83, 1 26 86, 2 27 89, 3 28 90, 4 29 89, 5 30 96, 6 31 96, 7 32 96, 8 33 90, 9 34 88, 10 35 89, 11 36 89, 12 37 87, 13 38 82, 14 39 76
  Tim Duncan (90s): 98 21 90, 99 22 94, 0 23 92, 1 24 94, 2 25 96, 3 26 96, 4 27 95, 5 28 93, 6 29 92, 7 30 92, 8 31 91, 9 32 91, 10 33 91, 11 34 89, 12 35 88, 13 36 90, 14 37 88, 15 38 85, 16 39 81
  arcs asked for: 
  Hakeem Olajuwon (60s): 85 22 90, 86 23 95, 87 24 96, 88 25 95, 89 26 96, 90 27 93
  Hakeem Olajuwon (90s): 96 33 95, 97 34 94, 98 35 89, 99 36 88, 0 37 83, 1 38 81, 2 39 78
  Wes Unseld (60s): 69 22 95, 70 23 86, 71 24 89, 72 25 89, 73 26 87, 74 27 87, 75 28 88, 76 29 88, 77 30 86, 78 31 85, 79 32 86, 80 33 86, 81 34 87
  Derrick Rose (90s): 9 20 84, 10 21 87, 11 22 98, 12 23 89, 14 25 80, 15 26 81, 16 27 82, 17 28 82, 18 29 78, 19 30 84, 20 31 85

DRAFT CLASSES  (top 10 picks: pick, club, player, overall in his first season on these rosters)
  1966 draft: 1 NYK Cazzie Russell 78; 2 DET Dave Bing 81; 3 SFW Clyde Lee 76; 4 STL Lou Hudson 82; 5 BAL Jack Marin 78; 6 CIN Walt Wesley 75; 7 LAL Jerry Chambers 75; 8 BOS Jim Barnett 75; 9 PHI Matt Guokas 69; 10 CHI Dave Schellhase 76
  1970 draft: 1 DET Bob Lanier 83; 2 SDR Rudy Tomjanovich 74; 3 ATL Pete Maravich 83; 4 BOS Dave Cowens 81; 5 CIN Sam Lacey 80; 6 SEA Jim Ard 73 (first played 1975); 7 CLE John Johnson 80; 8 POR Geoff Petrie 84; 9 BAL George Johnson 75; 10 PHO Greg Howard 69
  1980 draft: 1 GSW Joe Barry Carroll 81; 2 UTA Darrell Griffith 75; 3 BOS Kevin McHale 82; 4 CHI Kelvin Ransey 77; 5 DEN James Ray 75; 6 NJN Mike O'Koren 78; 7 NJN Mike Gminski 82; 8 PHI Andrew Toney 77; 9 SDC Michael Brooks 79; 10 POR Ronnie Lester 74
  1985 draft: 1 NYK Patrick Ewing 84; 2 IND Wayman Tisdale 77; 3 LAC Benoit Benjamin 79; 4 SEA Xavier McDaniel 80; 5 ATL Jon Koncak 77; 6 SAC Joe Kleine 72; 7 GSW Chris Mullin 79; 8 DAL Detlef Schrempf 74; 9 CLE Charles Oakley 75; 10 PHO Ed Pinckney 74
  1997 draft: 1 SAS Tim Duncan 90; 2 PHI Keith Van Horn 80; 3 BOS Chauncey Billups 74; 4 VAN Antonio Daniels 76; 5 DEN Tony Battie 70; 6 BOS Ron Mercer 81; 7 NJN Tim Thomas 78; 8 GSW Adonal Foyle 74; 9 TOR Tracy McGrady 80; 10 MIL Danny Fortson 70
  1999 draft: 1 CHI Elton Brand 79; 2 VAN Steve Francis 78; 3 CHH Baron Davis 79; 4 LAC Lamar Odom 79; 5 TOR Jonathan Bender 78; 6 MIN Wally Szczerbiak 80; 7 WAS Richard Hamilton 78; 8 CLE Andre Miller 80; 9 PHO Shawn Marion 81; 10 ATL Jason Terry 76
  2004 draft: 1 ORL Dwight Howard 81; 2 CHA Emeka Okafor 73; 3 CHI Ben Gordon 80; 4 LAC Shaun Livingston 77; 5 WAS Devin Harris 75; 6 ATL Josh Childress 77; 7 PHO Luol Deng 81; 8 TOR Rafael Araújo 66; 9 PHI Andre Iguodala 82; 10 CLE Luke Jackson 72 (first played 2006)
  2010 draft: 1 WAS John Wall 81; 2 PHI Evan Turner 77; 3 NJN Derrick Favors 77; 4 MIN Wesley Johnson 77; 5 SAC DeMarcus Cousins 80; 6 GSW Ekpe Udoh 71; 7 DET Greg Monroe 78; 8 LAC Al-Farouq Aminu 73; 9 UTA Gordon Hayward 72; 10 IND Paul George 81

RESULT: all checks passed
```
