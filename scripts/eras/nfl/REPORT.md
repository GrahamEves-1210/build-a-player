# Football eras data: report

Two files, built by the scripts in this folder from open data and the game's own ratings:

| file | seasons | size | gzip | players | season rows | team-seasons |
|---|---|---|---|---|---|---|
| `src/data/eras/nfl-60s.json` | 1966–1990 | 2.41 MB | 0.57 MB | 5,439 | 24,623 | 677 |
| `src/data/eras/nfl-90s.json` | 1995–2019 | 2.83 MB | 0.69 MB | 6,732 | 29,073 | 789 |

Size is over the first ~1.6 MB target; the lead has accepted it (the files are lazy-loaded) and the schema is unchanged.
The depth knob is `CAP` in `assemble.py` (36 men a club; `keep` is 30).

## Second pass (honours, rookies, line sides, durability)

- **Honours are now direct evidence for the season, and a hard validator section (section 8).** Misses before the pass: 475
  (26 of 50 MVPs not at the top of their position, 12 DPOY and 8 OPOY outside the top three, 353 first-team All-Pros outside
  the top N, 76 under a strong starter). **After: 0.** The rules, applied after the reshaping (`build.py`):
  an MVP season reads 95+ and at least two above the man's own card, an OPOY/DPOY season 93+, an AP first-team season 90+;
  a legend's honoured season may read up to 10 above his legends-file card (two grades on every rating is about ten overall);
  the best first-team man at a position is raised (by at most 3) to the best non-legend there and the non-legends sit under him;
  then every first-team man is lifted into the top N (4 QB/TE/K, 6 RB/LB, 8 WR/OL/DL/DB; doubled in 1966–69, two leagues and
  two first teams), a player of the year into the top three and the MVP to the top. 507 seasons were raised to a floor, 144
  lifted into the top group, 7 held under the first team. Two MVPs read under 95 because of the +10 limit (Bradshaw 1978 at 94).
- **Two parsing faults found on the way, both fixed.** (1) The Pro Bowl list for S–V prints bare years, not links: every
  Pro Bowl of every player from S to V was missing in the first pass (Starr, Staubach, Lawrence Taylor, Unitas, the Sanderses,
  the Smiths…): 5,463 selections linked then, 6,358 now. (2) On the All-AFL pages the second-team column was read as first
  team when it carried no "-2" tag. **Art Powell in 1966 is the case: the AFL's own team had him first, the AP second.** The
  first team used everywhere is now the AP's (its All-AFL team for AFL clubs), so Alworth (91) is the top receiver of 1966 and
  Powell is 90.
- **Rookies and age.** A rookie is at least 5 under his peak (3 if first-team All-Pro or an award winner as a rookie), a
  second-year man 2 under (not if honoured), and nobody 36 or older is at his best unless he held a first-team honour or
  award that year (or is a quarterback with a Pro Bowl, or a kicker). Lawrence Taylor 1981 is 96 (peak 99), Dickerson 1983
  91 → 94, Marino 1983 89 → 96, Elway 82 → 98, Manning 78 → 99, Brady 73 → 99. Section 9 prints every first overall pick and
  30 names per file. Where the top-N rule and the rookie rule collide (a rookie first-team All-Pro), the honour wins.
- **Offensive line sides: 208 player-stints curated** from knowledge of those lines (`CURATED_OL` in `league.py`): Lombardi's
  Packers, the Cowboys of the 1970s and 1990s (Tuinei LT, Newton LG, Stepnoski / Donaldson C, Larry Allen RG 1995–96, LT
  1997–98, LG after, Erik Williams RT), the Hogs, the Raiders (Shell LT, Upshaw LG, Otto / Dalby C), the Steelers, the
  Dolphins, Muñoz, Hannah, Webster, Slater, Pace, Ogden, Walter Jones, Roaf, Boselli and so on. These are from memory, not a
  data source; they cover 1,344 starter-seasons before 2000. The rest stay assumed (counts below).
- **Unmatched honours**: nicknames and alternate spellings are resolved (Ed "Too Tall" Jones, Jumbo Elliott, Jay Ratliff,
  Rocky Freitas, Charley Cowan, George Saimes, Walt Suggs, Al "Bubba" Baker…). All-Pro lines unmatched from 1966 on: 15 → 5
  (three are page junk, two are "no selections"). Pro Bowl rows unmatched: 23, all long snappers or men who debuted after 2019.
- **Durability**: every input is copied to `~/bap-era-raw/nfl/` (155 MB, 325 entries: `zy/` 15 MB, `kg/` 13 MB, `ss/` 1.6 MB,
  the rest CSV and wikitext) and `run.sh` defaults to it; the work folder defaults to `~/bap-era-raw/nfl-work/`.
- **Not changed, and why**: Washington keeps its historical name (owner call later). The legends-file card is still the
  rating in a legend's best *un-honoured* seasons, so Jurgensen is a 78 in Washington and Namath an 84 outside 1968–69. The
  1974 first overall pick (Ed "Too Tall" Jones) is still `-1` in the 1974 draft list: the draft page prints "Ed Jones" and a
  1975 defensive back of that name takes the row; his seasons and honours are right. Fullbacks named All-Pro from 1985 on are
  not treated as first-team running backs (they are blockers). Curated line spots were not extended past the lines I am sure of.

## Third pass (QA fixes)

1. **Regular season only.** The game-log cut was by date, and in 1966–69 the NFL's playoffs began before the AFL's regular
   season ended, so NFL playoff games slipped into 1967–69 lines (Kelly 1967 1,301 → 1,205; Lamonica 1969 3,578/40 → 3,302/34).
   `agg_gamelogs.py` now also drops any game whose date and score are a playoff game's, and repeated game rows in the
   snapshot. Validator rule added: every `lines` row has g ≤ `format.games` (0 over; two traded men who really played 17
   games in 2004 are capped at 16).
2. **Honours to the right man.** Awards are resolved with the club on the award line and the side of the ball (Mark Carrier
   the Bears safety, Michael Thomas the Saints receiver, Larry Brown the Washington back); the Super Bowl MVP reads the game
   named first in the row (2015 is Von Miller); a career-start bug that hid the Browns' Walter Johnson is fixed; long
   snappers / punters / returners on the Pro Bowl list are skipped (one was matching a namesake). First-team All-Pro counts
   are 21–26 a season from 1970 (2000 was 13: a table with a broken `class="wikitable` quote; 2018 was 34: the page's
   club-by-club summary tables were read as teams); 1966–69 are 44–66 (two leagues; the 1969 NFL page does not tag the AP
   separately). New validator section 10 lists any award on the wrong side of the ball or to a man with no row (0), and any
   All-Pro / Pro Bowl line whose club or side does not fit the matched man: 15, all read and all the right man (the page
   prints a later club, or he was a two-way man). Award winners and first-team All-Pros are always kept on their club's rows.
3. **Names.** New top-level `aka: { "<playerIdx>": [[from, to, "name then"], …] }`: Chad Johnson (Ochocinco 2008–11),
   Steve Smith Sr. (Steve Smith 2001–13), Ahmad Rashad (Bobby Moore 1972), Maurice Jones-Drew (Maurice Drew 2006).
   `players[].n` is now Joe Greene, Cris Collinsworth, Chad Johnson, Ed "Too Tall" Jones. **Legends-file spellings to report
   to the owner: `wr-legends.js` has "Chris Collinsworth" (Cris) and "Chad Ochocinco"; `dl-legends.js` has "Mean Joe
   Greene".** Colleges carry the name of the day for the renames in `COLLEGE_THEN` (`league.py`): Memphis State, North Texas
   State, East Texas State, Southwest Texas State, Northeast Louisiana, Southwestern Louisiana, Troy State, Texas A&I,
   Detroit, Central State (Oklahoma), Southwest Missouri State, West Texas State, Texas Western, Arlington State, Livingston,
   Mankato State, Arkansas AM&N (counts in the build report). Other renamed schools are not covered.
4. **Ratings that did not read like the season** (before → after, rank at the position in brackets):
   Josh Allen 2018 88 (8) → 71, 2019 98 (3) → 77; Amari Cooper 2019 99 (1) → 90 (6); Cooper Kupp 2017 90 → 83; Derrick Henry
   2019 89 (7) → 92 (1); Unitas 1966 85 (7) → 88 (6); Jurgensen 1966 78 (17) → 90 (3), 1967 78 → 92 (3); Bobby Douglass 1972
   85 (4) → 82 (11); Staubach 1971 87 → 92 (1), 1973 86 → 92 (1), 1977 87 → 88, 1978 87 → 92, 1979 86 → 92 (1); Steve Young
   1986 86 (4) → 80 (18); Tedy Bruschi 2003–04 98 → 90 (98 in his one anchor season); Doug Atkins 1966 96 → 88, then back to 98 as the anchor of his Bears stint (see the correction below). Causes fixed, not names:
   a card written from TODAY's play (a legend stint that runs past 2019) is now only a ceiling, the season comes from the
   model, the honours and the stat line; **stat titles are evidence** (the leader in passer rating, rushing yards or
   receiving yards reads 92+, in passing yards / touchdowns, rushing touchdowns, catches or receiving touchdowns 90+, and
   is top three at his position; each league has its own in 1966–69); a Pro Bowl quarterback reads 88+; a quarterback's
   running counts half as much and a poor passer's volume less; a legend's season with another club is judged by that
   season's own line; a line or defense legend without a first-team honour that season is held under his card (second team
   90, Pro Bowl 89, none 88); a man 36 or older is held 2 + (age − 36) under his younger best. Still short of the brief:
   Steve Young 1986 is 80, not ~72 (he ranks 18th of 28 starters), Josh Allen 2019 is 77, not ~80.
5. **Men missing from a season.** A first-round pick is always on his club's rows as a rookie (the room grows by one):
   Grabowski and Ball 1966, Clint Jones and Hyland 1967, Billy Ray Smith and Jeffcoat 1983 are in. 44 first-round picks have
   no row in their draft year because they did not play in the league that season or are not in the roster file (Jim Kelly
   and Gary Anderson 1983 in the USFL, Bo Jackson 1986, Ray Guy a punter, injuries and holdouts; list in section 10).
   A traded man goes with the club of his last game (666 player-seasons moved; Randy Moss 2010 is Tennessee).
6. **`draftAFL["1966"]`** is rebuilt in page order with clean overall numbers (club cells spanning two rows were dropping
   picks: Rick Norton is No. 2, Bill Yearby No. 9, Rodger Bird No. 10); the redshirt (futures) draft is separate in
   `draftAFLRedshirt["1966"]`, numbered from 1. Rounds 1–7 in full, later rounds only for men in the file, as in `draft`.
7. **`honors` 1966–69** also carry `aflMvp`, `aflRoy`, `nflChamp`, `aflChamp` (the AFL awards and both league champions are
   entered by hand in `league.py`; the AFL rookie of the year is UPI's, from memory). An AFL MVP season reads 95+.

**Correction after the third pass (the owner's rule: a legend progresses up to his full state, the card).** The hold on
line and defense legends without a first-team honour now applies only to their non-peak seasons. The best season of every
card stint in the data is an anchor: it reads the card at least, whatever his honours, and no hold (rookie step, age 36+,
honour ceiling) touches it; honours and stat titles only lift above the card or decide which season is the peak. **Every card stint with a season under 35 in the files reaches the card in its best season** (kickers included; the
counts are in the build log); the honours check is
still at 0 misses, the honoured man being lifted where a carded legend sat above him. The other 132 legend entries are
cards written from today's play (stints running past 2019): by the third-pass rule they are ceilings, not anchors.
**Exception: a card stint whose only seasons in the data are at age 35 or older does not anchor.** Those seasons are judged
on their own evidence with the age fade and read 89 at most unless honoured that year; they are counted apart (the list is
in the build log, Appendix B). Where the rules meet: a legend's one anchor season can sit above his honours that year (Tedy Bruschi
reads 98 in one season and 90 in his other Pro Bowl / second-team years).

## Fourth pass (arcs that read like careers, games played)

- **Line and defense arcs** (`build.py`, after the honours rules): a healthy season between two of a man's own reads at
  most 4 under the lower of them, two such seasons in a row at most 5; a legend's season with a club he has no card for
  keeps the honours ceiling (second team 90, Pro Bowl 89, none 88). Seasons 6+ under both neighbours (a saw) across both
  files: 99 for ol/dl/lb/db before, 0 after (Butkus 1971 90 → 95, Lawrence Taylor 1987 90 → 95, Bruce Smith 1989
  90 → 95, Deacon Jones in San Diego 1972 98 → 90). A real year out hurt (under 60% of the schedule where the games are
  known) keeps its dip: Ray Lewis 2002 and 2005.
- **A skill man's missed season** (under 40% of the schedule or none) is read off the years around it the same way:
  Peyton Manning 2011 77 → 85, Andrew Luck 2017 77 → 87.
- **`gp`** (new top-level key): `{ "<season>": { "<players index>": games } }` for every row where the man played under
  three quarters of the schedule (0 for a skill man with no games). The engine marks the season and hands the job to the
  man behind a starter who really missed it (`lib/career.js`).
- Section 8 (honours) still 0 misses.

## Re-run

```
bash scripts/eras/nfl/run.sh                 # raw data from ~/bap-era-raw/nfl, work files in ~/bap-era-raw/nfl-work
bash scripts/eras/nfl/run.sh <raw dir> [<work dir>]
```

That is `fetch.sh` (skips files already there; about 15 minutes from an empty folder, Wikipedia at one request per 1.5 s with
back-off), `export_game.mjs` (the game's ratings to `<work>/game.json`, through esbuild from `node_modules`), `build.py`
(the two JSON files and `<work>/build_report.json`, about 30 s) and `validate.py` (output pasted at the end of this file).
`python3 scripts/eras/nfl/sheet.py 60s 1966 GB` prints one club's season as a depth chart. Python 3 stdlib only.
Everything is deterministic: variation is hashed from the player id.

## Sources (all open; Pro-Football-Reference itself is never requested)

| what | source | used for |
|---|---|---|
| `nfl_roster_<y>.csv` 1966–2019 | nflverse-data release `rosters` | who was on which club, position, height, weight, birth date, jersey (1999+ only) |
| `nfl_players.csv`, `nfl_draft_picks.csv` | nflverse | ids, college, career span, drafts 1980+, career weighted AV, honours counts |
| `nfl_depth_<y>.csv` 2001–2019 | nflverse `depth_charts` | weeks as a first-teamer, exact slot (LT/LG/C/RG/RT, CB/S) |
| `nfl_stats_<y>.csv` 1999–2025 | nflverse `stats_player` | season lines 2017–19, defensive lines 1999+, kicking; 2020–25 only to calibrate on today's players |
| `fdp_<y>.csv` 1970–2019 | fantasydatapros/data | games started for QB/RB/WR/TE |
| `zy/` | Kaggle `zynicide/nfl-football-player-stats` (public, a 2017 snapshot of per-game lines and bios) | **season lines back to the 1950s for every position** (the 1.1 GB game file is boiled down to regular-season lines by `agg_gamelogs.py`), draft lines for all eras, college, Hall of Fame |
| `kg/` | Kaggle `kendallgillies/nflstatistics` (NFL.com career tables) | field goals by distance and longest, games started for linemen (1990s on), fills |
| `ss/spreadspoke_scores.csv` | Kaggle `tobycrabtree/nfl-scores-and-betting-data` | every score since 1966: W-L-T, points per game, champions |
| Wikipedia wikitext | `<y> All-Pro Team`, `<y> All-AFL Team`, `List of Pro Bowl players, …`, Hall of Fame list, AP MVP / OPOY / DPOY / Rookie of the Year, Super Bowl MVP, `<y> NFL draft` 1950–79, `<y> American Football League draft` | honours by year, awards, drafts before 1980 |
| the game | `src/data/*.js`, `*-legends.js`, `nfl-teams.js` | attr keys, OVR formulas (re-implemented and checked), size formulas, legends, today's distribution |

The season pages (`<y> NFL season`) the first fetch job pulled are not used: standings come from the scores, divisions and
playoff formats are entered by hand in `league.py`.

## Method

1. **People.** Roster rows are joined across seasons on gsis id or name + birth date (22,169 people, 96,045 player-seasons).
   Bios and season lines are joined on name + birth date (18,418 linked to the game-log set, 11,520 to NFL.com).
2. **Season value** (QB/RB/WR/TE) from the real line, normalised to that season's league (attempt share and adjusted yards per
   attempt against the league's for a QB; scrimmage yards per scheduled game for a back; share of an average club's passing
   yards for a receiver), so 1966 and 2015 compare. An injury year is scaled to a full one.
3. **Peak overall, fitted on the game's own ratings.** Per position, least squares of the game's OVR on: a quality number
   (skill: mean of the two best season values in his best four-year window; line and defense: career AV per season), its
   square root, Pro Bowls / first-team / second-team All-Pro in that window, other Pro Bowls, Hall of Fame, era. Sample: the
   legends files (target = the legend entry's OVR, features from his years with that club) plus today's players
   (target = today's OVR, features from 2022–25). Career AV is real for men drafted 1980+; for the rest it is imputed from
   seasons played and honours (fit below).

   | position | n (legends + today) | R² | mean abs error | legends MAE / bias | today MAE / bias |
   |---|---|---|---|---|---|
   | QB | 160 (92 + 68) | 0.73 | 3.33 | 2.91 / +0.61 | 3.90 / −0.82 |
   | RB | 189 (104 + 85) | 0.78 | 2.16 | 1.94 / +0.54 | 2.44 / −0.66 |
   | WR | 223 (115 + 108) | 0.73 | 2.89 | 2.51 / +0.85 | 3.30 / −0.91 |
   | TE | 176 (93 + 83) | 0.83 | 1.70 | 1.54 / +0.30 | 1.89 / −0.34 |
   | OL | 273 (144 + 129) | 0.69 | 3.06 | 2.57 / +0.66 | 3.61 / −0.74 |
   | DL | 264 (126 + 138) | 0.67 | 3.11 | 3.20 / +0.81 | 3.03 / −0.74 |
   | LB | 206 (125 + 81) | 0.74 | 2.71 | 2.39 / +0.53 | 3.21 / −0.82 |
   | DB | 233 (124 + 109) | 0.63 | 3.04 | 3.14 / +0.44 | 2.93 / −0.50 |

   Career-AV imputation (w_av on seasons, honours; 1980–2010 draftees): OL R² 0.82 (MAE 7.9 AV), DL 0.89 (6.2), LB 0.85 (6.3),
   DB 0.86 (5.8). The game's OVR formulas are re-implemented in `model.py`: 807 of 830 file OVRs reproduce exactly (the 23 are
   DB legends whose stored `ovr` is one off `calcOVRDB`; the engine's formula is used). Size formulas: OL 319/320, DL 280/280,
   LB 253/253, DB 263/263. QB/RB/WR/TE size is hand-entered in the files, so the rule is recovered by regression on height and
   weight (R² QB 0.73, RB 0.93, WR 0.93, TE 0.82).
4. **Career arc.** Skill positions: the drop in season value from his best is turned into OVR points with the fitted value
   curve, blended with an age/experience arc when he barely played; first- and second-year men take an extra step down.
   Line and defense: there is no stat line before 1982 and none for linemen, so an honoured season is the evidence
   (first-team All-Pro = peak, second team, Pro Bowl, none), on an experience/age arc, with starts (2001+) and sacks /
   interceptions / tackles (1982+) where they exist.
5. **Legends.** A legend's seasons with the listed club in the listed years are re-based so the best one is the legend
   file's ratings; the others scale from it, and an honoured season may read above the card (second pass). **971 legend
   stints have a season in the files; after the correction to the third pass all 838 card stints reach the card in their
   best season (the other 132 are today's cards, used as ceilings).** Before that correction some peaked outside the files (before 1966 or after 2019) or have only rookie and
   second-year seasons inside them; the list is in Appendix C. With another club he scales from the nearest stint, at most
   3 above the card.
6. **Shape of the league.** Each season, each position, starters and the rest separately: non-legends are moved to the
   quantiles of today's league in the game (mean move: QB +2.2, RB +0.7, WR +1.9, TE +3.4, OL +0.6, DL +1.5, LB −2.2,
   DB +0.9). Legends at their peak are not moved, nobody is carried past a legend he ranked below, and the lift tapers to
   1.5 at the top, so the top of the scale belongs to the evidence. Section 7 of the validation compares the percentiles.
   Result: the bulk matches today; the top of each season is set by the legends and that season's honours (step 6b).
   6b. **The season's honours** then act directly: see "Second pass" above.
7. **Ratings.** A profile (the position's typical shape in the game's files by spot, the player's own evidence, seeded
   variation), the era shift, his age (young: more legs, less head; old: the reverse), then a solve so the game's formula
   returns the overall: hit exactly on 56,251 of 56,254 rows (the other three are one off). Evidence used: QB completion % / yards per completion /
   interception % against the league, rushing yards per game; RB weight, yards per carry, catches per game; WR yards per
   catch, catches per game; TE receiving yards per game and era; DL/LB sacks per 16 games (1982+); LB/DB share of a defense's
   interceptions; OL/DL/LB/DB size from the game's formula on that season's listed weight; OL length from height.
8. **Era.** Absolute skills move with the league: QB accuracy by the season's completion percentage ((cmp% − 64.5) / 3.2
   grades, floor −4), QB legs −1.6 in 1966 easing to 0 by 2011, TE blocking up and route running down before 1990, linemen's
   size straight from the formula (starters average 252 lb and size 0.0 in 1966; 315 lb and 5.3 in 2019; 5.7 today).
   **Kickers are rated straight from the kicking record, not reshaped**: accuracy from a three-season field-goal percentage
   (2.2 points a grade above 80%, 8.5 below), power from longest field goal where NFL.com has it (era average otherwise),
   clutch seeded plus honours. Average kicker: power 1.5 / accuracy 1.3 / OVR 70 in 1966, 5.0 / 4.5 / 80 in 1995,
   6.5 / 5.9 / 85 in 2019 (today 6.3 / 5.9). Leadership, awareness and the like are relative and do not move.

## League structure

Hand-entered in `league.py`, W-L-T from the scores file. Checked by `validate.py`: 24 clubs in 1966 (15 NFL + 9 AFL), 25 in
1967, 26 from 1968, 28 from 1976, 30 in 1995, 31 in 1999, 32 from 2002; every club's W+L+T equals the games played.
1966–69 are two leagues (`conf` `NFL` / `AFL`); `format` carries `seedsBy` and `roundsBy` per league for those years as well
as the plain `seeds` / `rounds`. 1982 is 9 games with the 16-team tournament, 1987 is 15. Section 2 of the validation
prints every relocation and expansion.

## Assumptions and guesses (every one)

- **Team ids**: Rams `LA` 1966–81, `RAM` 1982–94, `STL` 1995–2015, `LA` 2016–19. Raiders `OAK` / `RAI` 1982–94 / `OAK`.
  Cardinals `STL` to 1987, `PHO` 1988–93, `ARI`. Colts `BAL` to 1983. Oilers `HOU` to 1996, then `TEN`. Ravens `BAL` 1996+,
  Texans `HOU` 2002+ (no overlap inside a season). Chargers `SD`, `LAC` 2017+. Patriots `BOS` to 1970.
- **Washington is named "Redskins"**, the club's real name through 2019. One constant (`WAS_NAME` in `league.py`) if the
  owner wants it softened for a 12–16 audience. **Owner call.**
- **Colours** are era colours from memory for ARI, ATL, DEN, IND, LAC, LAR, NE, NYJ, PHI, SEA, TB, TEN, JAX (`COLORS` in
  `league.py`); every other club uses today's colours from `nfl-teams.js`. None were checked against a source.
- **AFL discount.** All-AFL / AFL All-Star picks count 0.5 of an NFL one through 1965, 0.6 in 1966–67, 0.8 in 1968–69; AFL
  stat values are multiplied by 0.82 / 0.88 / 0.94. Judgement, not fitted.
- **Non-legend ceiling.** A man who is not in a legends file has his predicted peak halved above 89 (the files keep four per
  franchise per position, so the top of the scale is theirs). Judgement.
- **Offensive line sides before 2001.** The roster files say tackle / guard / centre, not left or right. Legends keep the
  slot in the legends file; a few 1966–67 All-Pro pages name the side; depth charts give it from 2001. Otherwise the side is
  assumed (seeded, and from 1985 the better tackle is put on the left): 265 of 505 starter-seasons in the 1960s, 673 of
  1,340 in the 1970s, 704 of 1,400 in the 1980s, 346 of 895 in 1990 and 1995–99, 29 after 2000. Curated spots (second
  pass): 138, 463, 500, 243 in those decades.
- **CB or S** where the roster file only says DB: legends file, Pro Bowl / All-Pro listing, the bio's position, his other
  seasons; failing all of those the heavier men are the safeties, keeping two of each (78 row-seasons in the 1960s, 38 in
  the 1970s, 58 in the 1980s, 39 from 1990 on).
- **Edge or DT**: DE = edge, DT/NT = dt. A 3-4 club short of a second tackle has its heaviest end moved inside (170
  row-seasons in all). **83 outside linebackers are EDGE on their sack record** (1982+: a best season of 8+ sacks and 4.5 a
  year), and the rush linebackers the game keeps in `dl-legends.js` (Lawrence Taylor, Derrick Thomas, DeMarcus Ware) are
  EDGE as they are in the game. Before 1982 there are no sack counts, so only legends are moved.
- **Starters for the line and the defense before 2001** are the best men by rating plus games played (1970+), not known
  starts: nothing open has games started for them. 2001+ uses the weekly depth charts. QB/RB/WR/TE starters are by real
  usage (starts from 1970, attempts / touches / yards before).
- **Career start** for men already in the league in 1966 is the draft year, or age 22 where there is no draft line (473 men).
- **1987 standings** are entered by hand (`REC_1987`): the scores file leaves out the three replacement-player weeks. They
  agree with the file's 12 games for every club. `env.ppg` for 1987 is from those 12 games.
- **`env.sackPg` before 1988** is an estimate: individual sack counts are incomplete, so it is a league sack rate of 8.6%
  of dropbacks through 1977 easing to 7.6% by 1987 (from memory) on the real attempts. From 1988 it is counted.
- **`env`, everything else**: counted. `ppg` from the scores; `passYpg` (gross, not net of sacks), `rushYpg`, `cmpPct`,
  `passAttPg`, `rushAttPg`, `intPct`, `ypc`, `fgPct` are sums of the player lines over team-games.
- **All-Pro**: `allPro1` is the AP first team (the AP's All-AFL team for AFL clubs in 1966–69); `allPro2` is a second team
  or a first team from other selectors only (including the AFL's own team where the AP differed). The 1966–67 pages mark the first team in bold.
- **Awards**: AP. `oroy` 1966 is the AP's rookie of the year (one award until 1967). Co-winners (1997, 2003 MVP) keep the
  first name on the page.
- **1966 draft**: `draft["1966"]` is the NFL draft, `draftAFL["1966"]` the separate AFL draft (same row format). A player's
  own `d` is the club he signed with where both leagues drafted him, else the NFL line. From 1967 there is one draft.
- **Draft rows**: rounds 1–7 in full; later rounds only for men who are in the file. A drafted man who made a roster but is
  not among the men kept is `-1` with his name, the same as one who never made it.
- **Kickers of the 1960s**: the man who actually kicked is the kicker whatever he was listed as (16 team-seasons: Lou
  Michaels, Gene Mingo, Wayne Walker, Sam Baker…). **Five rows list a man twice**, at his position and as the kicker,
  because he really did both: Gino Cappelletti (BOS 1966, 1967), George Blanda (OAK 1967 and 1969 as kicker and second
  quarterback), Jim O'Brien (BAL 1972). If the engine needs one row per man per season, drop the position
  row.
- **Punters are out** unless he was also the place-kicker.

## Gaps

- **Jersey numbers**: the roster files have them from 1999. Before that only legends (from the game's files) and men whose
  number with the same club is known from a later season: 4,213 of 24,623 rows in the 60s file, 28,758 of 29,073 in the 90s
  file. The rest are `-1`.
- **Linemen and pre-1982 defenders have no stat line anywhere open.** Their level is career length, honours, draft and (1980+
  draftees) career AV; their arc is honours and age. A good player who was never honoured and played before 1980 is rated on
  how long he lasted.
- **Short groups in the roster files: 88 team-seasons inside the two files**, all filled with real men of that club that
  year from the nearest position (a back as the fourth receiver 51 times, a receiver or lineman as the second tight end 36
  times, a linebacker on the line once). Mostly 1966–79, plus the run-and-shoot Lions and Oilers of 1989–90 who
  carried no tight ends. No Wikipedia roster was needed and nobody is invented. List in Appendix C.
- **Field-goal distance** is on file for only some kickers before the 1990s; the rest get the era's typical long.
- **Games started** before 1970 for skill players and before 2001 for everyone else: not available.
- **Wikipedia matching**: see "Second pass": 5 All-Pro lines (junk) and 23 Pro Bowl rows (long snappers, post-2019 debuts)
  are unmatched.

## Things that look wrong and are not fixed

- **Quarterbacks of the 1960s and 1970s without an honour that season stay low**, because the legends file rates them
  low: Unitas 83 in 1966 (95 in 1967, his MVP year), Namath 83–84 outside 1968–69 (90), Jurgensen 78, Staubach 85–87.
- **A weak first-team All-Pro pulls a position's top down a little in a few seasons** (1972 QB: Earl Morrall 90 heads the
  list; 1973: John Hadl 90, with Jim Plunkett at 89 right behind him on a poor year).
- **MVP ties**: where another quarterback's card is as high, the MVP is raised to match, not above (1995 Favre and Elway 96;
  2013 Manning and Rodgers 97).
- **Kicker legends tower over their peers** in the early years (Groza 91 at 42, Bakken 87, Stenerud 92 against an average
  of 70): the legends file grades them against their era, everyone else is graded on the absolute record.
- **Offensive line sides that are neither curated nor on a depth chart are still guesses** (1,988 starter-seasons before 2000).
- **Men 36 or older at their best rating *in the file***: 22 (section 9). They held an honour that year (Bruce Matthews,
  Rod Woodson, Reggie White, Gannon, Elway) or their better seasons are before the file starts (Parilli, Atkins, Moon, Krieg).
- **Names follow the legends file where a man is in it**, typos included ("Chris Collinsworth", "Mean Joe Greene").
- **1974 draft**: the first overall pick shows as `-1` (see "Second pass").

## Appendix A: validation output (`validate.py`)

```
FILE nfl-60s.json: 2475947 bytes (2.48 MB), gzip 587003 bytes
FILE nfl-90s.json: 2901508 bytes (2.90 MB), gzip 710750 bytes

== 1. STRUCTURE ==
60s: 5518 players, 24794 season rows, 677 team-seasons; teams per season 1966:24 1967:25 1968:26 1970:26 1976:28 1990:28
   ratings outside 0-11: 0 | under keep minimum: none | wrong starter count: none | slot rules not met (roster did not allow): none | men listed twice on a club (kicker who also started at a position): 5
   jersey numbers known: 4223 of 24794 rows | honours filled (mvp/opoy/dpoy/oroy/droy/sbMvp): mvp 25/25 opoy 19/25 dpoy 20/25 oroy 25/25 droy 24/25 sbMvp 25/25
   OL/DL/LB/DB size more than 3 grades from the formula on the career bio (legends keep the file's size; weights change by season): 69 rows
90s: 6786 players, 29243 season rows, 789 team-seasons; teams per season 1995:30 1999:31 2002:32 2019:32
   ratings outside 0-11: 0 | under keep minimum: none | wrong starter count: none | slot rules not met (roster did not allow): none | men listed twice on a club (kicker who also started at a position): 0
   jersey numbers known: 28928 of 29243 rows | honours filled (mvp/opoy/dpoy/oroy/droy/sbMvp): mvp 25/25 opoy 25/25 dpoy 25/25 oroy 25/25 droy 25/25 sbMvp 25/25
   OL/DL/LB/DB size more than 3 grades from the formula on the career bio (legends keep the file's size; weights change by season): 204 rows

== 2. RELOCATIONS / EXPANSION (team id, city, name by season) ==
  NE: 1966 BOS Boston Patriots -> 1971 NE New England Patriots
  LV: 1966 OAK Oakland Raiders -> 1982 RAI Los Angeles Raiders -> 1995 OAK Oakland Raiders
  IND: 1966 BAL Baltimore Colts -> 1984 IND Indianapolis Colts
  ARI: 1966 STL St. Louis Cardinals -> 1988 PHO Phoenix Cardinals -> 1995 ARI Arizona Cardinals
  LAR: 1966 LA Los Angeles Rams -> 1982 RAM Los Angeles Rams -> 1995 STL St. Louis Rams -> 2016 LA Los Angeles Rams
  CLE: 1966 CLE Cleveland Browns -> 1996 absent -> 1999 CLE Cleveland Browns
  BAL: 1966 absent -> 1996 BAL Baltimore Ravens
  TEN: 1966 HOU Houston Oilers -> 1997 TEN Tennessee Oilers -> 1999 TEN Tennessee Titans
  HOU: 1966 absent -> 2002 HOU Houston Texans
  LAC: 1966 SD San Diego Chargers -> 2017 LAC Los Angeles Chargers
  SEA: 1966 absent -> 1976 SEA Seattle Seahawks
  TB: 1966 absent -> 1976 TB Tampa Bay Buccaneers
  CAR: 1966 absent -> 1995 CAR Carolina Panthers
  JAX: 1966 absent -> 1995 JAX Jacksonville Jaguars
  NO: 1966 absent -> 1967 NO New Orleans Saints
  CIN: 1966 absent -> 1968 CIN Cincinnati Bengals
  1966: 14 games, seeds {'NFL': 2, 'AFL': 2}, byes 0, rounds {'NFL': ['NFL Championship', 'Super Bowl'], 'AFL': ['AFL Championship', 'Super Bowl']}
     Eastern Conference: STL 8-5-1 ATL 3-11-0 CLE 9-5-0 DAL 10-3-1 NYG 1-12-1 PHI 9-5-0 PIT 5-8-1 WAS 7-7-0 | Eastern Division: BUF 9-4-1 MIA 3-11-0 BOS 8-4-2 NYJ 6-6-2 HOU 3-11-0 | Western Conference: CHI 5-7-2 DET 4-9-1 GB 12-2-0 BAL 9-5-0 LA 8-6-0 MIN 4-9-1 SF 6-6-2 | Western Division: DEN 4-10-0 KC 11-2-1 SD 7-6-1 OAK 8-5-1
  1969: 14 games, seeds {'NFL': 4, 'AFL': 4}, byes 0, rounds {'NFL': ['Conference Championship', 'NFL Championship', 'Super Bowl'], 'AFL': ['Interdivisional Playoff', 'AFL Championship', 'Super Bowl']}
  1970: 14 games, seeds 4, byes 0, rounds ['Divisional', 'Conference Championship', 'Super Bowl']
  1976: 14 games, seeds 4, byes 0, rounds ['Divisional', 'Conference Championship', 'Super Bowl']
     AFC Central: CIN 10-4-0 CLE 9-5-0 PIT 10-4-0 HOU 5-9-0 | AFC East: BUF 2-12-0 BAL 11-3-0 MIA 6-8-0 NE 11-3-0 NYJ 3-11-0 | AFC West: DEN 9-5-0 KC 5-9-0 SD 6-8-0 OAK 13-1-0 TB 0-14-0 | NFC Central: CHI 7-7-0 DET 6-8-0 GB 5-9-0 MIN 11-2-1 | NFC East: STL 10-4-0 DAL 11-3-0 NYG 3-11-0 PHI 4-10-0 WAS 10-4-0 | NFC West: ATL 4-10-0 LA 10-3-1 NO 4-10-0 SEA 2-12-0 SF 8-6-0
  1977: 14 games, seeds 4, byes 0, rounds ['Divisional', 'Conference Championship', 'Super Bowl']
  1982: 9 games, seeds 8, byes 0, rounds ['First Round', 'Second Round', 'Conference Championship', 'Super Bowl']
  1987: 15 games, seeds 5, byes 3, rounds ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl']
  1995: 16 games, seeds 6, byes 2, rounds ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl']
  2002: 16 games, seeds 6, byes 2, rounds ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl']
  2019: 16 games, seeds 6, byes 2, rounds ['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl']
  champions: 1966:GB 1967:GB 1968:NYJ 1969:KC 1970:BAL 1971:DAL 1972:MIA 1973:MIA 1974:PIT 1975:PIT 1976:OAK 1977:DAL 1978:PIT 1979:PIT 1980:OAK 1981:SF 1982:WAS 1983:RAI 1984:SF 1985:CHI 1986:NYG 1987:WAS 1988:SF 1989:SF 1990:NYG 1995:DAL 1996:GB 1997:DEN 1998:DEN 1999:STL 2000:BAL 2001:NE 2002:TB 2003:NE 2004:NE 2005:PIT 2006:IND 2007:NYG 2008:PIT 2009:NO 2010:GB 2011:NYG 2012:BAL 2013:SEA 2014:NE 2015:DEN 2016:NE 2017:PHI 2018:NE 2019:KC

== 3. TOP 5 OVERALL BY POSITION ==
  1966
    QB: Bart Starr GB 95, Len Dawson KC 92, Sonny Jurgensen WAS 90, Joe Namath NYJ 90, Frank Ryan CLE 90
    RB: Jim Nance BOS 95, Leroy Kelly CLE 92, Gale Sayers CHI 92, Clem Daniels OAK 91, Charley Taylor WAS 91
    WR: Pat Studstill DET 92, Lance Alworth SD 92, Bob Hayes DAL 92, Otis Taylor KC 90, Art Powell OAK 90
    TE: John Mackey BAL 90, Fred Arbanas KC 90, Mike Ditka CHI 88, Pete Retzlaff PHI 87, Jackie Smith STL 87
    OL: Jim Parker BAL 94, Forrest Gregg GB 94, Ron Mix SD 92, Mick Tingelhoff MIN 90, Jon Morris BOS 90
    DL: Deacon Jones LA 99, Willie Davis GB 93, Bob Lilly DAL 93, Merlin Olsen LA 91, Buck Buchanan KC 91
    LB: Ray Nitschke GB 95, Chuck Howley DAL 95, Bobby Bell KC 95, Nick Buoniconti BOS 94, Dick Butkus CHI 94
    DB: Herb Adderley GB 96, Willie Wood GB 90, Willie Brown DEN 90, Mel Renfro DAL 90, Larry Wilson STL 90
    K: Lou Groza CLE 89, Jim Bakken STL 87, Mike Mercer KC 73, Bruce Gossett LA 71, Mike Clark PIT 70
  1967
    QB: Johnny Unitas BAL 95, Daryle Lamonica OAK 95, Sonny Jurgensen WAS 92, Len Dawson KC 92, Joe Namath NYJ 92
    RB: Leroy Kelly CLE 92, Jim Nance BOS 92, Gale Sayers CHI 92, Emerson Boozer NYJ 92, Mike Garrett KC 90
    WR: Otis Taylor KC 92, Lance Alworth SD 92, Homer Jones NYG 92, George Sauer NYJ 92, Don Maynard NYJ 92
    TE: John Mackey BAL 90, Billy Cannon OAK 90, Jackie Smith STL 87, Willie Frazier SD 86, Aaron Thomas NYG 86
    OL: Forrest Gregg GB 93, Ron Mix SD 92, Walt Sweeney SD 90, Ralph Neely DAL 90, Jim Tyrer KC 90
    DL: Deacon Jones LA 99, Willie Davis GB 93, Bob Lilly DAL 93, Merlin Olsen LA 91, Buck Buchanan KC 91
    LB: Tommy Nobis ATL 95, Bobby Bell KC 95, Dick Butkus CHI 94, Chuck Howley DAL 94, Dave Robinson GB 93
    DB: Herb Adderley GB 92, Willie Wood GB 90, Willie Brown OAK 90, Miller Farr HOU 90, Lem Barney DET 90
    K: George Blanda OAK 90, Jan Stenerud KC 89, Lou Groza CLE 87, Jim Bakken STL 87, Mike Mercer BUF 72
  1972
    QB: Billy Kilmer WAS 92, Joe Namath NYJ 90, Earl Morrall MIA 90, Roger Staubach DAL 88, Norm Snead NYG 88
    RB: Larry Brown WAS 95, O.J. Simpson BUF 93, Mercury Morris MIA 91, Calvin Hill DAL 91, Ron Johnson NYG 87
    WR: John Gilliam MIN 92, Harold Jackson PHI 92, Gene Washington SF 92, Otis Taylor KC 91, Fred Biletnikoff OAK 90
    TE: Ted Kwalick SF 90, Charlie Sanders DET 88, Raymond Chester OAK 87, Bob Trumpy CIN 86, Rich Caster NYJ 85
    OL: Larry Little MIA 92, Ron Yary MIN 91, Rayfield Wright DAL 91, John Niland DAL 90, Gene Upshaw OAK 90
    DL: Joe Greene PIT 98, Claude Humphrey ATL 95, Carl Eller MIN 93, Bill Stanfill MIA 93, Alan Page MIN 91
    LB: Dick Butkus CHI 99, Dave Wilcox SF 94, Chris Hanburger WAS 94, Willie Lanier KC 93, Jack Ham PIT 93
    DB: Willie Brown OAK 90, Mel Renfro DAL 90, Ken Ellis GB 90, Jimmy Johnson SF 90, Dick Anderson MIA 90
    K: Jan Stenerud KC 92, Garo Yepremian MIA 90, George Blanda OAK 88, Chester Marcol GB 88, Jim Bakken STL 87
  1973
    QB: Roger Staubach DAL 92, Roman Gabriel PHI 90, John Hadl LA 90, Ken Stabler OAK 88, Bob Griese MIA 88
    RB: O.J. Simpson BUF 95, Larry Csonka MIA 90, Floyd Little DEN 90, Calvin Hill DAL 90, Lawrence McCutcheon LA 89
    WR: Harold Jackson LA 92, Harold Carmichael PHI 92, John Gilliam MIN 91, Paul Warfield MIA 90, Ron Shanklin PIT 87
    TE: Charlie Sanders DET 89, Ted Kwalick SF 88, Charle Young PHI 88, Riley Odoms DEN 86, Bob Trumpy CIN 86
    OL: Larry Little MIA 92, Ron Yary MIN 91, Rayfield Wright DAL 91, Tom Mack LA 90, Reggie McKenzie BUF 90
    DL: Joe Greene PIT 95, Claude Humphrey ATL 95, Alan Page MIN 94, Jack Youngblood LA 93, Carl Eller MIN 92
    LB: Jack Ham PIT 94, Isiah Robertson LA 94, Willie Lanier KC 93, Lee Roy Jordan DAL 92, Chris Hanburger WAS 92
    DB: Mel Renfro DAL 93, Dick Anderson MIA 93, Willie Brown OAK 91, Mel Blount PIT 91, Robert James BUF 90
    K: Jan Stenerud KC 92, Garo Yepremian MIA 90, George Blanda OAK 88, Jim Bakken STL 87, Bruce Gossett SF 73
  1978
    QB: Terry Bradshaw PIT 94, Roger Staubach DAL 92, Fran Tarkenton MIN 90, Bob Griese MIA 88, Archie Manning NO 88
    RB: Walter Payton CHI 95, Greg Pruitt CLE 90, Earl Campbell HOU 90, Delvin Williams MIA 90, David Sims SEA 90
    WR: Wesley Walker NYJ 92, Steve Largent SEA 90, Sammy White MIN 89, John Jefferson SD 89, Lynn Swann PIT 88
    TE: Dave Casper OAK 90, Henry Childs NO 87, Riley Odoms DEN 86, Billy Joe DuPree DAL 85, Russ Francis NE 84
    OL: John Hannah NE 97, Mike Webster PIT 92, Dan Dierdorf STL 92, Leon Gray NE 90, Larry Little MIA 90
    DL: Jack Youngblood LA 96, Randy White DAL 91, Louie Kelcher SD 90, Lee Roy Selmon TB 90, Larry Brooks LA 90
    LB: Randy Gradishar DEN 98, Jack Ham PIT 97, Robert Brazile HOU 96, Jack Lambert PIT 96, Ted Hendricks OAK 92
    DB: Louis Wright DEN 94, Mike Haynes NE 93, Mel Blount PIT 92, Willie Buchanon GB 90, Thom Darden CLE 90
    K: Mark Moseley WAS 92, Jan Stenerud KC 92, Garo Yepremian MIA 90, Pat Leahy NYJ 88, Rolf Benirschke SD 87
  1984
    QB: Dan Marino MIA 96, Joe Montana SF 94, John Elway DEN 89, Neil Lomax STL 88, Dave Krieg SEA 88
    RB: Walter Payton CHI 95, Eric Dickerson RAM 93, Marcus Allen RAI 90, John Riggins WAS 90, Tony Dorsett DAL 88
    WR: Roy Green STL 92, Art Monk WAS 92, Mark Clayton MIA 90, Mark Duper MIA 89, James Lofton GB 89
    TE: Kellen Winslow SD 92, Ozzie Newsome CLE 90, Todd Christensen RAI 89, Doug Cosbie DAL 87, Steve Jordan MIN 85
    OL: Dwight Stephenson MIA 96, Anthony Muñoz CIN 96, John Hannah NE 93, Russ Grimm WAS 91, Mike Webster PIT 90
    DL: Lawrence Taylor NYG 99, Howie Long RAI 94, Richard Dent CHI 93, Dan Hampton CHI 93, Rickey Jackson NO 92
    LB: Mike Singletary CHI 97, Clay Matthews Jr. CLE 96, Karl Mecklenburg DEN 93, Rod Martin RAI 91, Harry Carson NYG 91
    DB: Mike Haynes RAI 94, Ronnie Lott SF 93, Kenny Easley SEA 93, Michael Downs DAL 90, Mark Haynes NYG 90
    K: Nick Lowery KC 93, Morten Andersen NO 93, Mark Moseley WAS 92, Norm Johnson SEA 91, Gary Anderson PIT 90
  1986
    QB: John Elway DEN 96, Dan Marino MIA 94, Tommy Kramer MIN 93, Joe Montana SF 93, Jay Schroeder WAS 88
    RB: Eric Dickerson RAM 94, Walter Payton CHI 92, Joe Morris NYG 90, George Rogers WAS 90, Roger Craig SF 89
    WR: Jerry Rice SF 98, Al Toon NYJ 90, Mark Duper MIA 89, Cris Collinsworth CIN 89, Steve Largent SEA 88
    TE: Todd Christensen RAI 90, Mark Bavaro NYG 90, Steve Jordan MIN 86, Kellen Winslow SD 86, Ozzie Newsome CLE 85
    OL: Dwight Stephenson MIA 96, Anthony Muñoz CIN 94, Joe Jacoby WAS 92, Bruce Matthews HOU 91, Russ Grimm WAS 90
    DL: Reggie White PHI 99, Lawrence Taylor NYG 99, Rickey Jackson NO 96, Bruce Smith BUF 96, Michael Carter SF 92
    LB: Mike Singletary CHI 97, Karl Mecklenburg DEN 96, Harry Carson NYG 91, Wilber Marshall CHI 90, Frank Bush HOU 89
    DB: Ronnie Lott SF 98, LeRoy Irvin RAM 91, Hanford Dixon CLE 90, Deron Cherry KC 90, Darrell Green WAS 90
    K: Nick Lowery KC 93, Morten Andersen NO 93, Gary Anderson PIT 90, Rolf Benirschke SD 87, Ray Wersching SF 86
  1995
    QB: Steve Young SF 95, John Elway DEN 95, Jim Harbaugh IND 95, Brett Favre GB 95, Dan Marino MIA 93
    RB: Barry Sanders DET 96, Emmitt Smith DAL 95, Marshall Faulk IND 93, Ricky Watters PHI 91, Natrone Means SD 88
    WR: Jerry Rice SF 98, Cris Carter MIN 95, Michael Irvin DAL 94, Herman Moore DET 94, Carl Pickens CIN 94
    TE: Shannon Sharpe DEN 92, Ben Coates NE 90, Wesley Walls NO 85, Tony McGee CIN 85, Mark Chmura GB 85
    OL: Larry Allen DAL 95, Willie Roaf NO 94, Randall McDaniel MIN 94, Bruce Matthews HOU 93, Dermontti Dawson PIT 92
    DL: Reggie White GB 99, Bruce Smith BUF 97, John Randle MIN 94, Bryce Paup BUF 94, Michael Strahan NYG 93
    LB: Junior Seau SD 96, Ken Norton SF 90, Bryan Cox MIA 90, Winston Moss SEA 89, William Thomas PHI 89
    DB: Deion Sanders DAL 95, Darren Woodson DAL 94, Aeneas Williams ARI 94, Rod Woodson PIT 92, Tim McDonald SF 90
    K: Jason Elam DEN 94, Pete Stoyanovich MIA 92, Jason Hanson DET 92, Morten Andersen ATL 90, Steve Christie BUF 89
  1998
    QB: Steve Young SF 96, John Elway DEN 95, Randall Cunningham MIN 92, Brett Favre GB 92, Steve McNair TEN 89
    RB: Terrell Davis DEN 95, Barry Sanders DET 95, Marshall Faulk IND 93, Emmitt Smith DAL 92, Jamal Anderson ATL 90
    WR: Randy Moss MIN 96, Cris Carter MIN 94, Terrell Owens SF 93, O.J. McDuffie MIA 93, Jimmy Smith JAX 93
    TE: Shannon Sharpe DEN 93, Tony Gonzalez KC 90, Ben Coates NE 89, Wesley Walls CAR 87, Rickey Dudley OAK 86
    OL: Tony Boselli JAX 99, Larry Allen DAL 98, Orlando Pace STL 96, Willie Roaf NO 94, Jonathan Ogden BAL 94
    DL: Michael Strahan NYG 99, Reggie White GB 94, John Randle MIN 94, Bruce Smith BUF 94, Warren Sapp TB 92
    LB: Junior Seau SD 99, Zach Thomas MIA 95, Ray Lewis BAL 95, Mo Lewis NYJ 95, Derrick Brooks TB 95
    DB: Deion Sanders DAL 97, Ty Law NE 95, Charles Woodson OAK 92, Rodney Harrison SD 91, Sam Madison MIA 90
    K: Jason Elam DEN 94, Adam Vinatieri NE 94, Jason Hanson DET 92, Jeff Wilkins STL 91, Gary Anderson MIN 91
  2000
    QB: Peyton Manning IND 92, Brian Griese DEN 92, Rich Gannon OAK 90, Daunte Culpepper MIN 90, Kurt Warner STL 89
    RB: Marshall Faulk STL 96, Edgerrin James IND 92, Emmitt Smith DAL 91, Eddie George TEN 90, Robert Smith MIN 88
    WR: Randy Moss MIN 99, Terrell Owens SF 97, Torry Holt STL 94, Muhsin Muhammad CAR 94, Marvin Harrison IND 94
    TE: Tony Gonzalez KC 96, Wesley Walls CAR 87, Shannon Sharpe BAL 86, Chad Lewis PHI 86, Rickey Dudley OAK 85
    OL: Willie Roaf NO 99, Jonathan Ogden BAL 99, Larry Allen DAL 98, Walter Jones SEA 96, Orlando Pace STL 96
    DL: Michael Strahan NYG 96, Warren Sapp TB 94, Jason Taylor MIA 94, La'Roi Glover NO 93, Hugh Douglas PHI 92
    LB: Ray Lewis BAL 99, Junior Seau SD 98, Derrick Brooks TB 97, Brian Urlacher CHI 93, Mo Lewis NYJ 91
    DB: Sam Madison MIA 94, Champ Bailey WAS 91, Brian Dawkins PHI 91, Samari Rolle TEN 90, Rod Woodson BAL 90
    K: Jason Elam DEN 94, Adam Vinatieri NE 94, Jason Hanson DET 92, Phil Dawson CLE 91, Matt Stover BAL 91
  2004
    QB: Peyton Manning IND 95, Daunte Culpepper MIN 92, Tom Brady NE 91, Donovan McNabb PHI 90, Trent Green KC 89
    RB: LaDainian Tomlinson SD 96, Curtis Martin NYJ 92, Edgerrin James IND 90, Shaun Alexander SEA 88, Corey Dillon NE 88
    WR: Randy Moss MIN 95, Muhsin Muhammad CAR 95, Marvin Harrison IND 95, Chad Johnson CIN 95, Torry Holt STL 93
    TE: Tony Gonzalez KC 96, Antonio Gates SD 94, Jason Witten DAL 91, Jeremy Shockey NYG 88, Alge Crumpler ATL 87
    OL: Walter Jones SEA 99, Willie Roaf KC 97, Willie Anderson CIN 95, Orlando Pace STL 95, Jonathan Ogden BAL 95
    DL: Julius Peppers CAR 99, Dwight Freeney IND 98, Terrell Suggs BAL 94, Richard Seymour NE 93, Michael Strahan NYG 92
    LB: Ray Lewis BAL 99, Derrick Brooks TB 98, Tedy Bruschi NE 94, James Farrior PIT 93, Brian Urlacher CHI 92
    DB: Champ Bailey DEN 99, Ed Reed BAL 97, Brian Dawkins PHI 93, Troy Polamalu PIT 90, Ronde Barber TB 90
    K: Jason Elam DEN 94, Adam Vinatieri NE 94, Jason Hanson DET 92, Phil Dawson CLE 91, Jeff Wilkins STL 91
  2007
    QB: Tom Brady NE 98, Peyton Manning IND 91, Drew Brees NO 91, Brett Favre GB 91, Kurt Warner ARI 90
    RB: LaDainian Tomlinson SD 96, Adrian Peterson MIN 94, Brian Westbrook PHI 90, Ronnie Brown MIA 88, Frank Gore SF 88
    WR: Randy Moss NE 99, Terrell Owens DAL 97, Wes Welker NE 95, T.J. Houshmandzadeh CIN 95, Steve Smith Sr. CAR 95
    TE: Tony Gonzalez KC 95, Jason Witten DAL 94, Antonio Gates SD 92, Jeremy Shockey NYG 87, Heath Miller PIT 86
    OL: Walter Jones SEA 98, Alan Faneca PIT 95, Steve Hutchinson MIN 94, Jonathan Ogden BAL 94, Joe Thomas CLE 93
    DL: Shawne Merriman SD 98, DeMarcus Ware DAL 98, Jared Allen KC 96, James Harrison PIT 96, Kevin Williams MIN 93
    LB: Patrick Willis SF 96, Ray Lewis BAL 94, DeMeco Ryans HOU 94, Brian Urlacher CHI 92, Derrick Brooks TB 91
    DB: Ed Reed BAL 96, Champ Bailey DEN 95, Bob Sanders IND 93, Charles Woodson GB 92, Sean Taylor WAS 91
    K: Rob Bironas TEN 94, Stephen Gostkowski NE 93, Jason Elam DEN 93, Adam Vinatieri IND 93, Robbie Gould CHI 92
  2013
    QB: Peyton Manning DEN 95, Aaron Rodgers GB 94, Nick Foles PHI 93, Drew Brees NO 93, Cam Newton CAR 93
    RB: Marshawn Lynch SEA 94, Adrian Peterson MIN 93, LeSean McCoy PHI 92, Jamaal Charles KC 92, Matt Forte CHI 89
    WR: Calvin Johnson DET 99, A.J. Green CIN 96, Pierre Garcon WAS 94, Josh Gordon CLE 94, Demaryius Thomas DEN 94
    TE: Rob Gronkowski NE 96, Jason Witten DAL 93, Jimmy Graham NO 92, Antonio Gates SD 89, Vernon Davis SF 87
    OL: Joe Thomas CLE 98, Jason Peters PHI 94, Tyron Smith DAL 92, Marshal Yanda BAL 92, Ryan Kalil CAR 90
    DL: JJ Watt HOU 99, Terrell Suggs BAL 94, Robert Mathis IND 94, Ndamukong Suh DET 94, Cameron Jordan NO 93
    LB: Luke Kuechly CAR 99, NaVorro Bowman SF 96, Patrick Willis SF 94, Karlos Dansby ARI 94, Lawrence Timmons PIT 91
    DB: Richard Sherman SEA 97, Darrelle Revis TB 94, Patrick Peterson ARI 92, Earl Thomas SEA 92, Champ Bailey DEN 92
    K: Matt Prater DEN 95, Dan Bailey DAL 95, Rob Bironas TEN 94, Justin Tucker BAL 94, Stephen Gostkowski NE 93

== 4. CAREER ARCS (season:team OVR) ==
  Joe Namath (QB, b.1943, draft [1965, 1, 'NYJ']): 1966:NYJ 90 1967:NYJ 92 1968:NYJ 94 1969:NYJ 90 1970:NYJ 83 1971:NYJ 82 1972:NYJ 90 1973:NYJ 83 1974:NYJ 83 1975:NYJ 80 1976:NYJ 77 1977:LA 76
  Roger Staubach (QB, b.1942, draft [1964, 129, 'DAL']): 1969:DAL 71 1970:DAL 75 1971:DAL 92 1972:DAL 88 1973:DAL 92 1974:DAL 86 1975:DAL 88 1976:DAL 88 1977:DAL 88 1978:DAL 92 1979:DAL 92
  Walter Payton (RB, b.1954, draft [1975, 4, 'CHI']): 1975:CHI 84 1976:CHI 95 1977:CHI 97 1978:CHI 95 1979:CHI 95 1980:CHI 95 1981:CHI 91 1982:CHI 89 1983:CHI 92 1984:CHI 95 1985:CHI 95 1986:CHI 92 1987:CHI 88
  Joe Montana (QB, b.1956, draft [1979, 82, 'SF']): 1979:SF 74 1980:SF 86 1981:SF 93 1982:SF 93 1983:SF 94 1984:SF 94 1985:SF 93 1986:SF 93 1987:SF 94 1988:SF 94 1989:SF 96 1990:SF 96
  Jerry Rice (WR, b.1962, draft [1985, 16, 'SF']): 1985:SF 86 1986:SF 98 1987:SF 99 1988:SF 98 1989:SF 98 1990:SF 98
  Lawrence Taylor (DL, b.1959, draft [1981, 2, 'NYG']): 1981:NYG 96 1982:NYG 99 1983:NYG 99 1984:NYG 99 1985:NYG 99 1986:NYG 99 1987:NYG 96 1988:NYG 99 1989:NYG 99 1990:NYG 95
  Peyton Manning (QB, b.1976, draft [1998, 1, 'IND']): 1998:IND 77 1999:IND 92 2000:IND 92 2001:IND 88 2002:IND 88 2003:IND 95 2004:IND 95 2005:IND 93 2006:IND 93 2007:IND 91 2008:IND 95 2009:IND 95 2010:IND 89 2011:IND 85 2012:DEN 92 2013:DEN 95 2014:DEN 88 2015:DEN 74
  Tom Brady (QB, b.1977, draft [2000, 199, 'NE']): 2000:NE 73 2001:NE 91 2002:NE 90 2003:NE 92 2004:NE 91 2005:NE 95 2006:NE 94 2007:NE 98 2008:NE 88 2009:NE 92 2010:NE 98 2011:NE 96 2012:NE 96 2013:NE 92 2014:NE 91 2015:NE 93 2016:NE 96 2017:NE 98 2018:NE 91 2019:NE 90
  Randy Moss (WR, b.1977, draft [1998, 21, 'MIN']): 1998:MIN 96 1999:MIN 94 2000:MIN 99 2001:MIN 96 2002:MIN 96 2003:MIN 99 2004:MIN 95 2005:OAK 87 2006:OAK 80 2007:NE 99 2008:NE 97 2009:NE 93 2010:TEN 78 2012:SF 77
  Ray Lewis (LB, b.1975, draft [1996, 26, 'BAL']): 1996:BAL 89 1997:BAL 95 1998:BAL 95 1999:BAL 98 2000:BAL 99 2001:BAL 99 2002:BAL 92 2003:BAL 99 2004:BAL 99 2005:BAL 92 2006:BAL 94 2007:BAL 94 2008:BAL 94 2009:BAL 95 2010:BAL 94 2011:BAL 93 2012:BAL 92
  LaDainian Tomlinson (RB, b.1979, draft [2001, 5, 'SD']): 2001:SD 85 2002:SD 95 2003:SD 96 2004:SD 96 2005:SD 96 2006:SD 98 2007:SD 96 2008:SD 92 2009:SD 87 2010:NYJ 83 2011:NYJ 79
  Ed Reed (DB, b.1978, draft [2002, 24, 'BAL']): 2002:BAL 89 2003:BAL 94 2004:BAL 97 2005:BAL 93 2006:BAL 96 2007:BAL 96 2008:BAL 96 2009:BAL 92 2010:BAL 95 2011:BAL 92 2012:BAL 91 2013:NYJ 88
  Aaron Donald (DL, b.1991, draft [2014, 13, 'STL']): 2014:STL 96 2015:STL 98 2016:LA 98 2017:LA 97 2018:LA 99 2019:LA 99

== 5. DRAFT CLASSES: first 10 picks, rookie-year overall -> peak overall in the file ==
  1966 (159 rows in file): 1 ATL Tommy Nobis (LB) 89 -> 95; 2 LA Tom Mack (T) 82 -> 90; 3 PIT Dick Leftridge (RB) 72 -> 72; 4 PHI Randy Beisler (DE) 75 -> 81; 5 DAL John Niland (G) 81 -> 90; 6 WAS Charlie Gogolak (K) 68 -> 68; 7 MIN Jerry Shay (T) 74 -> 79; 8 STL Carl McAdams (LB) 74 in 1968 -> 76; 9 GB Jim Grabowski (RB) 73 -> 81; 10 NYG Francis Peay (T) 71 -> 76
  1970 (232 rows in file): 1 PIT Terry Bradshaw (QB) 71 -> 94; 2 GB Mike McCoy (DT) 76 -> 83; 3 CLE Mike Phipps (QB) 69 -> 80; 4 BOS Phil Olsen (DT) 73 in 1971 -> 78; 5 BUF Al Cowlings (LB) 76 -> 83; 6 PHI Steve Zabel (TE) 72 -> 85; 7 CIN Mike Reid (DT) 80 -> 90; 8 STL Larry Stegent (RB) no kept roster season; 9 SF Cedrick Hardman (DE) 78 -> 87; 10 NO Ken Burrough (WR) 77 -> 92
  1975 (233 rows in file): 1 ATL Steve Bartkowski (QB) 73 -> 90; 2 DAL Randy White (DT) 85 -> 91; 3 BAL Ken Huff (G) 69 -> 80; 4 CHI Walter Payton (RB) 84 -> 97; 5 CLE Mack Mitchell (DE) 74 -> 79; 6 HOU Robert Brazile (LB) 86 -> 96; 7 NO Larry Burton (WR) 73 -> 77; 8 SD Gary Johnson (DT) 85 -> 93; 9 LA Mike Fanning (DT) 74 -> 83; 10 SF Jimmy Webb (DT) 74 -> 80
  1981 (229 rows in file): 1 NO George Rogers (RB) 91 -> 91; 2 NYG Lawrence Taylor (LB) 96 -> 99; 3 NYJ Freeman McNeil (RB) 78 -> 92; 4 SEA Kenny Easley (DB) 84 -> 93; 5 STL E.J. Junior (LB) 78 -> 90; 6 GB Rich Campbell (QB) 61 -> 66; 7 TB Hugh Green (LB) 71 -> 88; 8 SF Ronnie Lott (DB) 95 -> 98; 9 LA Mel Owens (LB) 72 -> 88; 10 CIN David Verser (WR) 71 -> 75
  1983 (243 rows in file): 1 BAL John Elway (QB) 82 -> 98; 2 RAM Eric Dickerson (RB) 92 -> 94; 3 SEA Curt Warner (RB) 82 -> 87; 4 DEN Chris Hinton (T) 85 -> 89; 5 SD Billy Ray Smith Jr. (LB) 70 -> 86; 6 CHI Jimbo Covert (T) 83 -> 90; 7 KC Todd Blackledge (QB) 67 -> 72; 8 PHI Michael Haddix (RB) 73 -> 79; 9 HOU Bruce Matthews (G) 85 -> 98; 10 NYG Terry Kinard (DB) 78 -> 85
  1996 (254 rows in file): 1 NYJ Keyshawn Johnson (WR) 83 -> 89; 2 JAX Kevin Hardy (LB) 78 -> 90; 3 ARI Simeon Rice (DE) 84 -> 91; 4 BAL Jonathan Ogden (T) 92 -> 99; 5 NYG Cedric Jones (DE) 74 -> 80; 6 STL Lawrence Phillips (RB) 74 -> 79; 7 NE Terry Glenn (WR) 83 -> 88; 8 CAR Tim Biakabutuka (RB) 74 -> 84; 9 OAK Rickey Dudley (TE) 81 -> 86; 10 CIN Willie Anderson (T) 83 -> 95
  1998 (241 rows in file): 1 IND Peyton Manning (QB) 77 -> 95; 2 SD Ryan Leaf (QB) 65 -> 71; 3 ARI Andre Wadsworth (DE) 77 -> 82; 4 OAK Charles Woodson (DB) 92 -> 99; 5 CHI Curtis Enis (RB) 74 -> 80; 6 STL Grant Wistrom (DE) 76 -> 85; 7 NO Kyle Turley (T) 70 -> 91; 8 DAL Greg Ellis (DE) 78 -> 86; 9 JAX Fred Taylor (RB) 83 -> 88; 10 BAL Duane Starks (DB) 74 -> 80
  2001 (246 rows in file): 1 ATL Michael Vick (QB) 77 -> 90; 2 ARI Leonard Davis (T) 78 -> 85; 3 CLE Gerard Warren (DT) 79 -> 84; 4 CIN Justin Smith (DE) 80 -> 93; 5 SD LaDainian Tomlinson (RB) 85 -> 98; 6 NE Richard Seymour (DE) 84 -> 93; 7 SF Andre Carter (DE) 80 -> 84; 8 CHI David Terrell (WR) 73 -> 78; 9 SEA Koren Robinson (WR) 78 -> 85; 10 GB Jamal Reynolds (DE) 72 -> 72
  2004 (255 rows in file): 1 SD Eli Manning (QB) 69 -> 88; 2 OAK Robert Gallery (T) 73 -> 79; 3 ARI Larry Fitzgerald (WR) 85 -> 96; 4 NYG Philip Rivers (QB) 67 -> 92; 5 WAS Sean Taylor (DB) 86 -> 91; 6 CLE Kellen Winslow Jr. (TE) 73 -> 85; 7 DET Roy Williams (WR) 81 -> 87; 8 ATL DeAngelo Hall (DB) 73 -> 87; 9 JAX Reggie Williams (WR) 73 -> 83; 10 HOU Dunta Robinson (DB) 75 -> 85
  2011 (254 rows in file): 1 CAR Cam Newton (QB) 89 -> 96; 2 DEN Von Miller (LB) 94 -> 97; 3 BUF Marcell Dareus (DT) 78 -> 91; 4 CIN A.J. Green (WR) 91 -> 96; 5 ARI Patrick Peterson (DB) 90 -> 96; 6 ATL Julio Jones (WR) 88 -> 97; 7 SF Aldon Smith (DE) 75 -> 91; 8 TEN Jake Locker (QB) 71 -> 76; 9 DAL Tyron Smith (T) 82 -> 93; 10 JAX Blaine Gabbert (QB) 71 -> 76

== 6. ERA TREND: league-average QB accuracy / legs (starters), K power / accuracy, OL starter weight and size ==
  1966 qbAcc 5.4 qbLegs 4.4 qbOVR 84 | kPow 1.4 kAcc 1.2 kOVR 70 | olWt 252 olSize 0.0 | env cmp% 49.5 fg% 54.6 ppg 22.0
  1969 qbAcc 5.5 qbLegs 5.0 qbOVR 85 | kPow 2.1 kAcc 1.8 kOVR 72 | olWt 254 olSize 0.0 | env cmp% 51.5 fg% 54.8 ppg 21.0
  1972 qbAcc 4.8 qbLegs 4.8 qbOVR 81 | kPow 2.1 kAcc 2.5 kOVR 73 | olWt 255 olSize 0.0 | env cmp% 51.7 fg% 61.1 ppg 20.3
  1975 qbAcc 5.3 qbLegs 4.5 qbOVR 82 | kPow 2.7 kAcc 2.7 kOVR 74 | olWt 255 olSize 0.0 | env cmp% 52.5 fg% 64.2 ppg 20.6
  1978 qbAcc 5.1 qbLegs 4.5 qbOVR 81 | kPow 2.5 kAcc 3.0 kOVR 75 | olWt 257 olSize 0.0 | env cmp% 53.1 fg% 63.1 ppg 18.3
  1981 qbAcc 5.8 qbLegs 4.2 qbOVR 81 | kPow 3.0 kAcc 2.8 kOVR 75 | olWt 259 olSize 0.1 | env cmp% 54.6 fg% 65.9 ppg 20.7
  1984 qbAcc 5.5 qbLegs 4.0 qbOVR 82 | kPow 3.8 kAcc 4.0 kOVR 78 | olWt 263 olSize 0.2 | env cmp% 56.4 fg% 71.7 ppg 21.2
  1987 qbAcc 5.6 qbLegs 4.3 qbOVR 82 | kPow 3.5 kAcc 3.3 kOVR 75 | olWt 269 olSize 0.5 | env cmp% 54.8 fg% 70.3 ppg 22.0
  1990 qbAcc 5.5 qbLegs 5.0 qbOVR 82 | kPow 3.6 kAcc 3.9 kOVR 77 | olWt 276 olSize 0.8 | env cmp% 56.0 fg% 74.4 ppg 20.1
  1995 qbAcc 5.9 qbLegs 4.8 qbOVR 83 | kPow 5.1 kAcc 4.6 kOVR 80 | olWt 294 olSize 2.8 | env cmp% 58.2 fg% 77.4 ppg 21.5
  1998 qbAcc 6.0 qbLegs 4.6 qbOVR 82 | kPow 4.9 kAcc 5.0 kOVR 80 | olWt 305 olSize 3.9 | env cmp% 56.6 fg% 79.7 ppg 21.3
  2001 qbAcc 6.2 qbLegs 5.3 qbOVR 82 | kPow 5.1 kAcc 4.6 kOVR 80 | olWt 310 olSize 4.3 | env cmp% 59.0 fg% 76.3 ppg 20.2
  2004 qbAcc 6.5 qbLegs 4.7 qbOVR 82 | kPow 5.0 kAcc 5.1 kOVR 81 | olWt 313 olSize 4.8 | env cmp% 59.8 fg% 80.8 ppg 21.5
  2007 qbAcc 7.0 qbLegs 4.4 qbOVR 83 | kPow 5.7 kAcc 6.5 kOVR 85 | olWt 314 olSize 5.0 | env cmp% 61.2 fg% 82.8 ppg 21.7
  2010 qbAcc 6.3 qbLegs 4.8 qbOVR 82 | kPow 6.2 kAcc 6.0 kOVR 84 | olWt 315 olSize 5.0 | env cmp% 60.8 fg% 82.4 ppg 22.0
  2013 qbAcc 6.7 qbLegs 5.3 qbOVR 82 | kPow 6.7 kAcc 6.4 kOVR 86 | olWt 315 olSize 5.2 | env cmp% 61.2 fg% 86.5 ppg 23.4
  2016 qbAcc 7.1 qbLegs 5.5 qbOVR 83 | kPow 6.0 kAcc 5.9 kOVR 84 | olWt 315 olSize 5.2 | env cmp% 63.0 fg% 84.2 ppg 22.8
  2019 qbAcc 7.0 qbLegs 6.2 qbOVR 83 | kPow 5.8 kAcc 5.3 kOVR 82 | olWt 315 olSize 5.3 | env cmp% 63.5 fg% 81.6 ppg 22.8
  today (game files): qbAcc 6.4 qbLegs 6.6 (starters) | kPow 6.3 kAcc 5.9 | olSize 5.7

== 7. OVERALL DISTRIBUTION vs TODAY (percentiles 5/25/50/75/90/max; starters, then the rest) ==
  QB today: starters 72/78/82/90/95 max 99 | rest (n=52) 66/69/70/72/74
     1966: starters 71/79/86/88/90 max 95 | rest 66/69/70/72/74
     1978: starters 73/77/82/83/90 max 94 | rest 64/68/70/72/74
     1990: starters 71/78/81/88/93 max 96 | rest 64/69/70/72/74
     1995: starters 73/78/82/88/95 max 95 | rest 64/68/70/72/74
     2007: starters 71/78/82/88/91 max 98 | rest 63/68/70/72/74
     2019: starters 71/78/82/90/91 max 95 | rest 64/68/70/72/74
  RB today: starters 79/82/84/87/92 max 96 | rest (n=63) 73/75/77/79/81
     1966: starters 80/81/84/90/92 max 95 | rest 73/75/77/79/81
     1978: starters 80/82/84/87/90 max 95 | rest 73/75/77/79/82
     1990: starters 79/82/84/87/91 max 96 | rest 72/75/76/79/82
     1995: starters 77/82/84/87/93 max 96 | rest 73/75/77/79/81
     2007: starters 79/82/84/87/88 max 96 | rest 72/75/77/79/81
     2019: starters 78/82/84/87/90 max 92 | rest 72/75/77/79/81
  WR today: starters 75/77/81/88/91 max 99 | rest (n=33) 72/73/75/77/77
     1966: starters 74/78/81/85/89 max 92 | rest 70/73/75/76/77
     1978: starters 73/77/81/86/87 max 92 | rest 70/71/73/76/76
     1990: starters 75/78/81/85/88 max 98 | rest 70/72/75/76/77
     1995: starters 73/77/81/87/90 max 98 | rest 70/73/75/77/77
     2007: starters 74/77/81/87/91 max 99 | rest 71/73/75/77/77
     2019: starters 74/77/81/87/90 max 96 | rest 70/73/75/77/77
  TE today: starters 78/81/84/86/91 max 97 | rest (n=64) 72/74/76/78/79
     1966: starters 75/81/82/86/88 max 90 | rest 71/74/76/78/79
     1978: starters 77/81/84/84/86 max 90 | rest 72/74/76/78/79
     1990: starters 77/81/83/84/86 max 90 | rest 70/73/77/78/79
     1995: starters 77/80/83/84/85 max 92 | rest 72/73/77/78/79
     2007: starters 78/81/82/84/87 max 95 | rest 71/74/76/78/79
     2019: starters 77/81/84/86/89 max 95 | rest 71/74/76/78/79
  OL today: starters 72/75/78/83/86 max 97 | rest (n=0) -
     1966: starters 72/75/78/83/89 max 94 | rest 66/70/71/72/73
     1978: starters 72/75/78/82/87 max 97 | rest 66/70/71/72/73
     1990: starters 72/75/78/82/87 max 99 | rest 68/70/71/72/73
     1995: starters 72/75/78/82/86 max 95 | rest 66/70/71/72/73
     2007: starters 72/75/78/82/87 max 98 | rest 68/70/71/72/73
     2019: starters 71/75/78/83/87 max 97 | rest 66/69/71/72/72
  DL today: starters 76/80/83/86/90 max 99 | rest (n=24) 74/75/77/78/79
     1966: starters 76/80/83/86/90 max 99 | rest 72/75/77/78/79
     1978: starters 76/80/83/85/88 max 96 | rest 72/75/77/78/78
     1990: starters 76/80/83/85/90 max 99 | rest 74/75/77/78/79
     1995: starters 77/80/83/85/89 max 99 | rest 74/75/77/78/79
     2007: starters 76/80/83/86/89 max 98 | rest 72/75/77/78/79
     2019: starters 76/80/83/86/90 max 99 | rest 74/75/77/78/78
  LB today: starters 77/79/82/88/91 max 99 | rest (n=29) 69/71/72/77/79
     1966: starters 77/79/82/88/90 max 95 | rest 69/71/72/77/79
     1978: starters 76/79/82/88/89 max 98 | rest 69/71/72/77/79
     1990: starters 77/79/82/86/89 max 97 | rest 67/71/72/77/79
     1995: starters 77/79/83/88/89 max 96 | rest 69/71/72/77/79
     2007: starters 76/80/83/88/89 max 96 | rest 67/71/72/77/79
     2019: starters 75/79/82/88/90 max 96 | rest 69/70/72/77/79
  DB today: starters 74/78/82/85/90 max 99 | rest (n=3) 75/75/75/76/76
     1966: starters 74/78/81/85/90 max 96 | rest 68/71/74/75/75
     1978: starters 74/78/81/84/86 max 94 | rest 68/71/74/75/75
     1990: starters 74/78/81/85/88 max 99 | rest 69/72/74/75/75
     1995: starters 74/78/81/83/88 max 95 | rest 71/71/74/75/75
     2007: starters 72/78/80/85/87 max 96 | rest 70/72/74/75/75
     2019: starters 74/78/82/83/89 max 96 | rest 69/72/74/75/75
  K today: starters 75/77/82/94/95 max 99 | rest (n=0) -
     1966: starters 66/68/69/70/73 max 89 | rest -
     1978: starters 68/69/71/85/90 max 92 | rest -
     1990: starters 71/72/74/77/92 max 93 | rest -
     1995: starters 73/75/79/86/92 max 94 | rest -
     2007: starters 74/80/87/91/93 max 94 | rest -
     2019: starters 72/80/81/85/91 max 93 | rest -

== 8. HONOURS CHECK (the season's real honours against that season's ratings) ==
  allPro1 1274 | allPro1 at 90+ 1252 | dpoy 45 | mvp 50 | mvp under 95 1 | opoy 44
  misses: 0

== 10. HONOURS GO TO THE RIGHT MAN (side of the ball in the file; club and position on the award line from the build) ==
  60s first-team All-Pro per season: 1966:44 1967:44 1968:48 1969:66 1970:23 1971:23 1972:21 1973:22 1974:23 1975:23 1976:23 1977:21 1978:23 1979:24 1980:22 1981:25 1982:24 1983:22 1984:24 1985:25 1986:22 1987:19 1988:21 1989:24 1990:24
  90s first-team All-Pro per season: 1995:21 1996:24 1997:24 1998:24 1999:24 2000:24 2001:24 2002:24 2003:25 2004:26 2005:25 2006:24 2007:24 2008:22 2009:24 2010:24 2011:25 2012:24 2013:24 2014:22 2015:24 2016:21 2017:23 2018:23 2019:25
  award on the wrong side of the ball or to a man with no row: 0
  All-Pro / Pro Bowl lines whose club or side does not fit the matched man: 15
    - 1966 All-Pro "Gino Cappelletti" listed k, matched Gino Cappelletti is a wr
    - 1966 Pro Bowl "Marlin McKeever" listed lb, matched Marlin McKeever is a te
    - 1968 All-Pro "Nick Buoniconti" (MIA) matched Nick Buoniconti of NE
    - 1970 Pro Bowl "Cecil Turner" listed wr, matched Cecil Turner is a db
    - 1979 All-Pro "Lee Roy Selmon" (LAR) matched Lee Roy Selmon of TB
    - 1996 All-Pro "Sam Mills" (NO) matched Sam Mills of CAR
    - 1996 Pro Bowl "Chad Brown" (SEA) matched Chad Brown of PIT
    - 1996 Pro Bowl "John Henry Mills" listed rb, matched John Henry Mills is a lb
    - 2004 Pro Bowl "Patrick Kerney" (SEA) matched Patrick Kerney of ATL
    - 2008 Pro Bowl "John Carney" (LAC/NO) matched John Carney of NYG
    - 2012 Pro Bowl "Lorenzo Alexander" (KC/BUF) matched Lorenzo Alexander of WAS
    - 2014 All-Pro "Rob Gronkowski" (WAS) matched Rob Gronkowski of NE
    - 2014 Pro Bowl "Antoine Bethea" (IND) matched Antoine Bethea of SF
    - 2017 Pro Bowl "Andrew Whitworth" (CIN) matched Andrew Whitworth of LAR
    - 2017 Pro Bowl "Duane Brown" (HOU) matched Duane Brown of SEA
  1966-69 league honours: 1966 NFL mvp Bart Starr champ GB | AFL mvp Jim Nance roy Bobby Burnett champ KC; 1967 NFL mvp Johnny Unitas champ GB | AFL mvp Daryle Lamonica roy George Webster champ OAK; 1968 NFL mvp Earl Morrall champ BAL | AFL mvp Joe Namath roy Paul Robinson champ NYJ; 1969 NFL mvp Roman Gabriel champ MIN | AFL mvp Daryle Lamonica roy Greg Cook champ KC
  aka: Ahmad Rashad [[1972, 1972, 'Bobby Moore']]; Chad Johnson [[2008, 2011, 'Chad Ochocinco']]; Steve Smith Sr. [[2001, 2013, 'Steve Smith']]; Maurice Jones-Drew [[2006, 2006, 'Maurice Drew']]
  draftAFL 1966: 100 rows, picks 1..177 in order True; first ten: 1 MIA Jim Grabowski, 2 MIA Rick Norton, 3 BOS Karl Singer, 4 DEN Jerry Shay, 5 HOU Tommy Nobis, 6 KC Aaron Brown, 7 SD Don Davis, 8 BUF Mike Dennis, 9 NYJ Bill Yearby, 10 OAK Rodger Bird | redshirt draft: 72 rows
  first-round picks with no row in their draft year (did not play that season, or not in the roster file): 44 1966 8 STL Carl McAdams; 1966 12 CHI George Rice; 1967 11 SF Cas Banaszek; 1967 20 BAL Jim Detwiler; 1969 10 LA Jim Seymour; 1969 18 SD Bob Babich; 1970 4 BOS Phil Olsen; 1970 8 STL Larry Stegent; 1971 23 SF Tim Anderson; 1971 26 BAL Leonard Dunlap; 1972 4 STL Bobby Moore; 1972 25 MIA Mike Kadish; 1973 18 SF Mike Holmes; 1973 22 CLE Pete Adams; 1973 23 OAK Ray Guy; 1973 25 SD Johnny Rodgers; 1974 1 DAL Ed Jones; 1974 7 STL J. V. Cain; 1976 19 MIA Kim Bokamper; 1977 17 CLE Robert Jackson; 1977 26 BAL Randy Burke; 1978 15 STL Steve Little; 1978 20 LA Elvis Peacock; 1979 1 BUF Tom Cousineau; 1979 11 NO Russell Erxleben; 1980 4 GB Bruce Clark; 1981 13 MIA David Overstreet; 1981 17 PIT Keith Gary; 1981 28 BUF Booker Moore; 1983 14 BUF Jim Kelly; 1983 20 SD Gary Anderson; 1984 6 SD Mossy Cade; 1984 8 IND Leonard Coleman; 1984 13 MIN Keith Millard; 1986 1 TB Bo Jackson; 1986 23 RAM Mike Schad; 1986 24 RAI Bob Buczkowski; 1987 6 STL Kelly Stouffer; 1990 11 RAI Anthony Smith; 1999 29 MIN Dimitrius Underwood; 2006 17 MIN Chad Greenway; 2013 7 ARI Jonathan Cooper; 2015 3 JAX Dante Fowler; 2015 7 CHI Kevin White

== 9. ROOKIE YEAR -> PEAK (first overall picks, then famous names) ==
  first overall, 60s: 1966 Tommy Nobis 89 -> 95 (1967); 1967 Bubba Smith 81 -> 90 (1971); 1968 Ron Yary 81 -> 91 (1971); 1969 O.J. Simpson 80 -> 95 (1973); 1970 Terry Bradshaw 71 -> 94 (1978); 1971 Jim Plunkett 81 -> 86 (1973); 1972 Walt Patulski 74 -> 79 (1974); 1973 John Matuszak 76 -> 82 (1976); 1974 Ed Jones: not kept; 1975 Steve Bartkowski 73 -> 90 (1980); 1976 Lee Roy Selmon 84 -> 93 (1979); 1977 Ricky Bell 79 -> 84 (1979); 1978 Earl Campbell 90 -> 95 (1979); 1979 Tom Cousineau 86 in 1983 -> 86 (1983); 1980 Billy Sims 90 -> 90 (1980); 1981 George Rogers 91 -> 91 (1981); 1982 Kenneth Sims 77 -> 83 (1984); 1983 John Elway 82 -> 98 (1987); 1984 Irving Fryar 76 -> 87 (1985); 1985 Bruce Smith 90 -> 99 (1987); 1986 Bo Jackson 83 in 1987 -> 92 (1989); 1987 Vinny Testaverde 70 -> 76 (1990); 1988 Aundray Bruce 71 -> 72 (1989); 1989 Troy Aikman 71 -> 78 (1990); 1990 Jeff George 75 -> 75 (1990)
  first overall, 90s: 1995 Ki-Jana Carter 72 -> 78 (2001); 1996 Keyshawn Johnson 83 -> 89 (1998); 1997 Orlando Pace 90 -> 99 (1999); 1998 Peyton Manning 77 -> 95 (2003); 1999 Tim Couch 72 -> 77 (2002); 2000 Courtney Brown 75 -> 82 (2003); 2001 Michael Vick 77 -> 90 (2010); 2002 David Carr 72 -> 80 (2004); 2003 Carson Palmer 70 -> 91 (2005); 2004 Eli Manning 69 -> 88 (2008); 2005 Alex Smith 72 -> 92 (2017); 2006 Mario Williams 85 -> 94 (2008); 2007 JaMarcus Russell 68 -> 73 (2009); 2008 Jake Long 85 -> 90 (2010); 2009 Matthew Stafford 72 -> 88 (2014); 2010 Sam Bradford 73 -> 79 (2013); 2011 Cam Newton 89 -> 96 (2015); 2012 Andrew Luck 87 -> 92 (2014); 2013 Eric Fisher 75 -> 83 (2016); 2014 Jadeveon Clowney 75 -> 87 (2016); 2015 Jameis Winston 82 -> 91 (2019); 2016 Jared Goff 71 -> 88 (2018); 2017 Myles Garrett 85 -> 93 (2018); 2018 Baker Mayfield 76 -> 80 (2019); 2019 Kyler Murray 76 -> 76 (2019)
  famous, 60s: Joe Namath 1966:90 -> 94 (1968), last 1977:76 at 34; Gale Sayers 1966:92 -> 92 (1966), last 1970:83 at 27; Dick Butkus 1966:94 -> 99 (1968), last 1973:91 at 30; O.J. Simpson 1969:80 -> 95 (1973), last 1979:76 at 32; Joe Greene 1969:91 -> 98 (1972), last 1981:85 at 34; Terry Bradshaw 1970:71 -> 94 (1978), last 1983:72 at 34; Franco Harris 1972:87 -> 92 (1976), last 1983:83 at 33; Jack Lambert 1974:90 -> 99 (1976), last 1984:90 at 32; Walter Payton 1975:84 -> 97 (1977), last 1987:88 at 33; Earl Campbell 1978:90 -> 95 (1979), last 1985:78 at 30; Tony Dorsett 1977:84 -> 91 (1981), last 1988:82 at 34; Joe Montana 1979:74 -> 96 (1989), last 1990:96 at 34; Lawrence Taylor 1981:96 -> 99 (1982), last 1990:95 at 31; Ronnie Lott 1981:95 -> 98 (1986), last 1990:96 at 31; Eric Dickerson 1983:92 -> 94 (1986), last 1990:82 at 29; Dan Marino 1983:89 -> 96 (1984), last 1990:89 at 28; John Elway 1983:82 -> 98 (1987), last 1990:96 at 30; Jerry Rice 1985:86 -> 99 (1987), last 1990:98 at 27; Reggie White 1985:93 -> 99 (1986), last 1990:99 at 28; Bruce Smith 1985:90 -> 99 (1987), last 1990:99 at 27; Barry Sanders 1989:94 -> 96 (1990), last 1990:96 at 22; Deion Sanders 1989:88 -> 92 (1990), last 1990:92 at 23; Emmitt Smith 1990:91 -> 91 (1990), last 1990:91 at 21; Mike Singletary 1981:85 -> 98 (1985), last 1990:93 at 31; Anthony Muñoz 1980:92 -> 99 (1982), last 1990:99 at 32; Randy White 1975:85 -> 91 (1978), last 1988:83 at 35; Alan Page 1967:84 -> 96 (1971), last 1981:85 at 36; Ken Stabler (drafted 1968, first season in file 1970: 71) peak 95 (1974); Steve Largent 1976:85 -> 92 (1979), last 1989:81 at 34; Kellen Winslow 1979:80 -> 93 (1980), last 1987:89 at 29
  famous, 90s: Peyton Manning 1998:77 -> 95 (2003), last 2015:74 at 39; Tom Brady 2000:73 -> 98 (2007), last 2019:90 at 42; Randy Moss 1998:96 -> 99 (2000), last 2012:77 at 35; Ray Lewis 1996:89 -> 99 (2000), last 2012:92 at 37; LaDainian Tomlinson 2001:85 -> 98 (2006), last 2011:79 at 32; Ed Reed 2002:89 -> 97 (2004), last 2013:88 at 34; Aaron Donald 2014:96 -> 99 (2018), last 2019:99 at 28; Terrell Owens 1996:81 -> 97 (2000), last 2010:87 at 36; Marvin Harrison 1996:81 -> 95 (1999), last 2008:83 at 36; Jonathan Ogden 1996:92 -> 99 (2000), last 2007:94 at 33; Charles Woodson 1998:92 -> 99 (2009), last 2015:89 at 38; Brian Urlacher 2000:93 -> 99 (2001), last 2012:92 at 34; Drew Brees 2001:72 -> 94 (2011), last 2019:90 at 40; Aaron Rodgers 2005:72 -> 97 (2014), last 2019:91 at 35; Adrian Peterson 2007:94 -> 97 (2012), last 2019:83 at 34; Calvin Johnson 2007:85 -> 99 (2011), last 2015:92 at 29; Larry Fitzgerald 2004:85 -> 96 (2008), last 2019:88 at 36; Troy Polamalu 2003:84 -> 94 (2010), last 2014:88 at 33; Julius Peppers 2002:90 -> 99 (2004), last 2018:86 at 38; DeMarcus Ware 2005:89 -> 98 (2007), last 2016:88 at 34; JJ Watt 2011:86 -> 99 (2012), last 2019:95 at 30; Rob Gronkowski 2010:87 -> 99 (2011), last 2018:93 at 29; Patrick Mahomes 2017:75 -> 95 (2018), last 2019:90 at 23; Russell Wilson 2012:87 -> 92 (2015), last 2019:91 at 30; Von Miller 2011:94 -> 97 (2012), last 2019:95 at 30; Luke Kuechly 2012:93 -> 99 (2013), last 2019:95 at 28; Darrelle Revis 2007:87 -> 97 (2014), last 2017:75 at 32; Tony Gonzalez 1997:83 -> 96 (1999), last 2013:87 at 37; Champ Bailey 1999:85 -> 99 (2004), last 2013:92 at 35; Joe Thomas 2007:93 -> 98 (2009), last 2017:91 at 32
  men 36 or older at their best rating in the file (not kickers): 17 Babe Parilli 1966 age 37 QB 88; Bob Young 1979 age 36 OL 90; Doug Atkins 1966 age 36 DL 89; Ken Riley 1983 age 36 DB 90; Roger Staubach 1978 age 36 QB 92; Roger Staubach 1979 age 37 QB 92; Bubby Brister 1998 age 36 QB 73; Rich Gannon 2002 age 36 QB 95; Warren Moon 1995 age 38 QB 88; Warren Moon 1997 age 40 QB 88; Dave Krieg 1995 age 36 QB 80; Wade Wilson 1995 age 36 QB 72; Steve Young 1998 age 36 QB 96; Peyton Manning 2013 age 37 QB 95; Jeff Garcia 2007 age 37 QB 88; Tom Brady 2017 age 40 QB 98; Ben Roethlisberger 2018 age 36 QB 92

== RESULT ==
all hard checks passed (team counts, games played, row integrity, keep minimums, starter counts, ratings 0-11, an MVP and a champion every season, 150+ draft rows a year)
```

## Appendix B: build log (`build.py`)

```
rosters: 22169 people, 96045 player-seasons
game-log bios linked: 18418 of 22169 people; season lines: 81082
NFL.com bios linked: 11520 of 22169 people
nflverse season stat rows linked: 37204
fdp lines linked: 25745 (unlinked 383)
depth-chart starter lines: 18779
traded men moved to the club of their last game that season: 666
nflverse draft rows 1980-2019: 11121
career start moved back before the first roster file for 473 men (draft year, or age 22 when there is no draft line)
Pro Bowl / AFL All-Star selections linked: 6094 (rows not matched to a roster player, 1966+: 12)
All-Pro / All-AFL selections linked: 4956 (not matched, 1966+: 2)
Hall of Famers linked: 248
formula check: 807 of 830 game OVRs reproduced exactly
size formulas vs files: ol 319/320 dl 280/280 lb 253/253 db 263/263
size fits (size ~ height, weight): qb r2=0.73 mae=0.80 rb r2=0.93 mae=0.41 wr r2=0.93 mae=0.44 te r2=0.82 mae=1.09
legend entries matched to a player: 976; with years inside 1966-2019 but not found: 0
outside linebackers moved to EDGE on their sack record (1982+): 83
career-AV imputation (w_av ~ seasons, honours; fitted on 1980-2010 draftees): ol n=1105 r2=0.82 mae=8.0 dl n=1142 r2=0.89 mae=6.2 lb n=962 r2=0.85 mae=6.2 db n=1302 r2=0.86 mae=5.7
peak-OVR fit qb: n=149 (legends 81, today 68) r2=0.72 mae=3.32 | legends mae 2.81 bias +0.48 | today mae 3.93 bias -0.57
peak-OVR fit rb: n=179 (legends 94, today 85) r2=0.79 mae=2.10 | legends mae 1.84 bias +0.47 | today mae 2.39 bias -0.52
peak-OVR fit wr: n=203 (legends 95, today 108) r2=0.76 mae=2.72 | legends mae 2.25 bias +0.63 | today mae 3.14 bias -0.56
peak-OVR fit te: n=163 (legends 80, today 83) r2=0.85 mae=1.57 | legends mae 1.30 bias +0.07 | today mae 1.84 bias -0.07
peak-OVR fit ol: n=249 (legends 120, today 129) r2=0.70 mae=3.06 | legends mae 2.53 bias +0.47 | today mae 3.56 bias -0.43
peak-OVR fit dl: n=243 (legends 105, today 138) r2=0.68 mae=2.99 | legends mae 3.02 bias +0.57 | today mae 2.97 bias -0.44
peak-OVR fit lb: n=197 (legends 116, today 81) r2=0.74 mae=2.70 | legends mae 2.33 bias +0.49 | today mae 3.23 bias -0.70
peak-OVR fit db: n=220 (legends 111, today 109) r2=0.64 mae=2.99 | legends mae 3.06 bias +0.39 | today mae 2.91 bias -0.39
reshaping to today's distribution, mean move (OVR points) starters/backups: qb +2.4/+0.0 rb +0.7/-1.9 wr +2.1/+2.3 te +3.5/+1.8 ol +0.5/-4.2 dl +1.6/-0.7 lb -2.3/-7.2 db +1.0/-3.2
line and defense arcs: a dip between two of his own seasons eased 203, a two-year dip between his own seasons eased 51, legend away from his card club held to the honours ceiling 154
line and defense careers: past his prime, a point a year 719, the climb to his best, 3 a year at most (a rookie 6) 506
honours and age rules: 36 or older, under his best 39, card stints seen only at 35+ (no anchor) 8, first team raised to the season's best 12, held under the first team 9, legend anchor seasons 790, legend without a first-team honour held under his card 797, lifted into the top group 167, raised to the honour floor 876, rookie / second-year step 4852
solver: target OVR hit exactly on 56623 rows, off by 1 on 0, by 2+ on 0
card stints whose only seasons in the data are at 35 or older (no anchor, judged on the season): 10: Peyton Manning QB DEN (card 88, 2012-2015 at 36-39); Joe Montana QB KC (card 86, 1993-1994 at 37-38); Brett Favre QB MIN (card 86, 2009-2010 at 39-40); Steve Smith Sr. WR BAL (card 93, 2014-2016 at 35-37); Pete Retzlaff TE PHI (card 87, 1966-1966 at 35-35); Doug Atkins DL CHI (card 98, 1966-1966 at 36-36); Gino Marchetti DL IND (card 91, 1966-1966 at 39-39); Sam Mills LB CAR (card 93, 1995-1997 at 36-38); Lou Groza K CLE (card 96, 1966-1967 at 42-43); George Blanda K LV (card 90, 1967-1975 at 39-47)
legend anchors: 828 legend stints have a season in the files; 828 reach the legend ratings in their best season (on the card exactly, or above it in an honoured season); mean |OVR gap| of the rest 0.00
honours whose club / side of the ball does not fit the matched man: 15
src/data/eras/nfl-60s.json: 2475947 bytes, 5518 players, 24794 season rows, 5650 draft rows
src/data/eras/nfl-90s.json: 2901508 bytes, 6786 players, 29243 season rows, 6332 draft rows
```

## Appendix C: lists

**Legend stints whose best season in the files is not the legend rating** (name, position, franchise, legend OVR: best season in file → OVR that season):



**Groups filled from another position** (season, franchise, group←listed position, player):

1966 ARI wr←rb Bill Triplett; 1966 BUF te←wr Pete Mills; 1966 CHI wr←rb Ralph Kurek; 1966 DEN te←wr Jason Franci; 1966 LV wr←rb Billy Cannon; 1966 LV te←ol Dick Tyson; 1966 LAC wr←rb Jacque MacKinnon; 1966 LAC te←ol Ed Mitchell; 1966 NE wr←rb Bob Cappadona; 1966 NYJ te←wr Sammy Weir; 1966 TEN wr←rb John Henry Johnson; 1967 ARI wr←rb Roy Shivers; 1967 LAC wr←rb Paul Lowe; 1967 NE wr←rb J.D. Garrett; 1967 NYG wr←rb Bill Triplett; 1967 NYG wr←rb Allen Jacobs; 1967 NYJ te←ol Paul Seiler; 1968 DAL te←wr Dave McDaniels; 1968 GB te←ol Bob Skoronski; 1968 IND wr←rb Timmy Brown; 1968 KC te←wr Sam Longmire; 1968 NYG wr←rb Ronnie Blye; 1968 NYJ te←ol Sam Walton; 1968 SF wr←rb Bill Tucker; 1968 WAS wr←rb Pete Larson; 1969 GB wr←rb Dave Hampton; 1969 KC wr←rb Wendell Hayes; 1969 LAR wr←rb Willie Ellison; 1969 NO wr←rb Ernie Wheelwright; 1969 NO wr←rb Tom Barrington; 1969 NYJ wr←rb Lee White; 1969 WAS wr←rb Jerry Allen; 1970 CIN wr←rb Ron Lamb; 1970 MIN wr←rb Oscar Reed; 1970 NYG wr←rb Joe Morrison; 1970 PHI wr←rb Larry Watkins; 1971 GB wr←rb Perry Williams; 1971 IND wr←rb Don McCauley; 1971 NO wr←rb Hoyle Granger; 1971 NYG wr←rb Joe Morrison; 1971 SF wr←rb Jimmy Thomas; 1971 TEN te←wr Linzy Cole; 1972 BUF te←ol Tom Beard; 1972 LV wr←rb Pete Banaszak; 1972 NYG wr←rb Bobby Duhon; 1972 NYJ wr←rb Steve Harkey; 1972 PIT wr←rb Warren Bankston; 1972 SF te←ol John Watson; 1972 TEN te←ol Gene Ferguson; 1973 BUF te←ol Bob Penchion; 1973 IND wr←rb Sam Havrilak; 1973 LV te←ol Paul Seiler; 1973 NE wr←rb Mack Herron; 1973 PIT te←wr Glenn Scolnik; 1973 SF te←wr Mike Bettiga; 1975 BUF te←wr John Holland; 1975 CLE wr←rb Ken Brown; 1975 DAL wr←rb Charley Young; 1975 IND wr←rb Roosevelt Leaks; 1975 KC te←wr Reggie Craig; 1975 NO te←wr Gil Chapman; 1975 WAS wr←rb Ralph Nelson; 1976 DAL te←ol Jim Eidson; 1976 NO wr←rb Alvin Maxson; 1976 PHI wr←rb James McAlister; 1977 ARI wr←rb Jerry Latin; 1977 DAL te←wr Tony Hill; 1977 MIN wr←rb Sammy Johnson; 1977 WAS wr←rb Clarence Harmon; 1978 BUF te←wr Leonard Willis; 1978 CIN wr←rb Deacon Turner; 1978 DET te←wr Willie McGee; 1979 CLE te←wr John Smith; 1979 MIA wr←rb Norm Bulaich; 1979 SF wr←rb Lenvil Elliott; 1979 SEA te←wr Terry Carter; 1980 DAL wr←rb Preston Pearson; 1980 SEA te←ol Andre Hines; 1982 GB wr←rb Harlan Huckleby; 1984 NYG te←wr Tom Mullady; 1986 PIT te←wr Jessie Britt; 1989 DET te←wr John Ford; 1989 DET te←wr Mike Williams; 1990 DET te←wr Mike Farr; 1990 DET te←wr Jason Phillips; 1990 TEN te←wr Leonard Harris; 1990 TEN te←wr Bernard Ford

**Kicker was a position player, moved to K** (season, franchise, player, listed position):

1966 ATL Lou Kirouac (ol); 1966 CHI Roger LeClerc (ol); 1966 IND Lou Michaels (dl); 1966 MIA Gene Mingo (rb); 1966 TEN George Blanda (qb); 1967 DET Wayne Walker (lb); 1967 IND Lou Michaels (dl); 1967 TEN John Wittenborn (ol); 1967 WAS Gene Mingo (rb); 1969 IND Lou Michaels (dl); 1969 NE Gino Cappelletti (wr); 1969 PHI Sam Baker (rb); 1969 PIT Gene Mingo (rb); 1970 IND Jim O'Brien (wr); 1970 NE Gino Cappelletti (wr); 1970 PIT Gene Mingo (rb); 1971 IND Jim O'Brien (wr)

**Listed twice (position and kicker)**: 1966 NE Gino Cappelletti (wr); 1967 LV George Blanda (k+qb); 1967 NE Gino Cappelletti (wr); 1969 LV George Blanda (k+qb); 1972 IND Jim O'Brien (wr)

**All-Pro lines not matched to a roster player**: 1968 no selections; 1968 no selections

**How each spot was decided** (row-seasons by decade): db 1960s: roster file / legends / honours lists 530, weight and club balance (assumed) 80; db 1970s: roster file / legends / honours lists 1578, weight and club balance (assumed) 38; db 1980s: roster file / legends / honours lists 1624, weight and club balance (assumed) 60; db 1990s: roster file / legends / honours lists 1067, weight and club balance (assumed) 17; db 2000s: roster file / legends / honours lists 1917, weight and club balance (assumed) 9; db 2010s: roster file / legends / honours lists 1925, weight and club balance (assumed) 18; dl 1960s: roster file / legends 609; dl 1970s: roster file / legends 1598, moved inside/outside to fill the front or by weight (assumed) 11; dl 1980s: roster file / legends 1620, moved inside/outside to fill the front or by weight (assumed) 65; dl 1990s: roster file / legends 1057, moved inside/outside to fill the front or by weight (assumed) 24; dl 2000s: roster file / legends 1903, moved inside/outside to fill the front or by weight (assumed) 28; dl 2010s: roster file / legends 1902, moved inside/outside to fill the front or by weight (assumed) 44; ol 1960s: curated (league.CURATED_OL) 137, legend file 19, centre (listed C) 74, side assumed 266, depth chart / All-Pro listing 9; ol 1970s: curated (league.CURATED_OL) 463, side assumed 674, centre (listed C) 174, legend file 25, depth chart / All-Pro listing 4; ol 1980s: curated (league.CURATED_OL) 501, side assumed 705, legend file 33, centre (listed C) 159, depth chart / All-Pro listing 2; ol 1990s: curated (league.CURATED_OL) 244, side assumed 347, centre (listed C) 116, legend file 23, depth chart / All-Pro listing 165; ol 2000s: depth chart / All-Pro listing 1222, side assumed 23, centre (listed C) 25, curated (league.CURATED_OL) 126, legend file 194; ol 2010s: legend file 286, depth chart / All-Pro listing 1305, side assumed 8, centre (listed C) 1

**Peak-OVR model coefficients** (intercept, q, sqrt q, PB in window, AP1 in window, AP2 in window, other PB, HOF, era): QB [65.88, 0.452, 2.67, 0.293, 0.496, -0.818, 0.806, -0.871, 0.074]; RB [74.969, 0.536, 0.849, 0.37, 0.123, -0.141, 0.726, -1.547, -0.78]; WR [69.625, 1.285, 0.046, 0.517, 0.003, -0.087, 0.439, -0.636, 1.793]; TE [69.823, 0.661, 1.395, 0.623, 0.909, 0.041, 0.524, -0.406, 1.775]; OL [67.981, 0.583, 2.569, 1.132, 1.348, 1.318, -0.024, 1.856, 1.773]; DL [72.69, 0.326, 2.588, 1.849, 0.742, 0.363, -0.15, 1.105, 1.767]; LB [72.065, 0.236, 6.022, 0.206, 0.089, -0.685, -0.263, 0.233, -1.441]; DB [68.692, 0.681, 4.03, 0.042, 0.972, 0.909, -0.258, 0.931, 1.389]

The franchise codes in these lists are today's (`fr`): LV = Raiders, LAC = Chargers, LAR = Rams, IND = Colts, ARI = Cardinals, TEN = Oilers/Titans, NE = Patriots.
