# Final Drive: notes on the reference game

Study of 2mindrills.com ("Two-Minute Drill"), played in headless Chrome at 390x844 and 1280x800 on 2026-11-30
(Daily No. 50, Carolina at Tampa Bay, and their Survivor), plus a read of its public `game.json`, `engine_data.json`
and `engine.js` for the rule constants. Only the mechanics are matched in our mode; name, look, wording and layout
are our own.

## Situation setup
- A real spot from nflverse play-by-play: the real score, quarter clock, both teams' timeouts, ball on, down and
  distance, plus the players who were on the field, the point spread, home/away, roof and wind.
- Three kinds: **two-minute drill** (trailing or tied, the ball), **protect the lead** (ahead, the ball),
  **tied or end of the half**. Today's Daily was "PROTECT THE LEAD, up by 3, 2:14 left", 1st & 10 on the TB 43,
  TB 3 timeouts, CAR 2.
- The intro card: teams, season and week (playoff round when it is one), "up by / down by", "2:14 left in the game",
  "Your ball, 1st & 10 on your 43", both teams' timeouts, and "Can you do better than <real head coach>?".
- The drive starts with the clock stopped.
- Every day has a number (launch day = No. 1); the schedule is fixed in advance, the same for everyone.

## Snap flow (each offensive snap)
1. **Before the snap** (only when it matters): tempo **No-huddle (~16 s off), Huddle (~34 s), Milk it (~38 s)**, shown
   with the seconds it will cost, or "clock runs out". **Timeout** and **Spike** appear only when the team needs time
   (trailing or tied, or first half); Spike only on downs 1-3 inside 3:00 of the half; **Kneel** when it can end the
   game or the half (lead > 0 and time <= 40 s per kneel left + 30). A **"run it down"** option (bleed to ~3 s, then a
   timeout and the kick) shows inside 1:00 in field-goal range.
2. **Family**: Run / Pass / RPO / Trick, plus specials: **Field goal** (with distance and make %), **Punt** (4th down,
   own side of midfield), **Kneel**.
3. **The call (27 in all)**:
   - Run (9): RB outside strong/weak, RB off tackle strong/weak, RB inside strong/weak, RB up the middle, QB sneak
     (only 3 yards or less to go), QB designed run.
   - RPO (2): strong side, weak side.
   - Pass (12): quick strong/weak/middle, screen, deep strong/weak/middle, play-action short, play-action deep,
     rollout strong/weak, Hail Mary (only inside 0:30 and 30+ yards out).
   - Trick (4): flea-flicker, end-around, receiver pass, direct snap.
4. **Pass targets and routes**: the pass family shows each eligible receiver with his current route and its odds
   ("Dig · 67% caught · 9.7 yds a play", "11% PICKED"). Tap a receiver to make him the target, tap him again to cycle
   his route (go, post, dig, slant, hitch, out, flat, crosser, angle...). Default is **SNAP · OPEN MAN** (the QB takes
   whoever gets open), with "% sacked, scrambles or thrown away" shown. Play action / Roll out are toggles on the pass.
5. **Defense look** before every call: "Loaded box (7 or more near the line)", "Light box (6 or fewer)", "Showing
   blitz". The defense **adapts**: "They have seen your runs: expect more loaded boxes."
6. **Result panel**: yards banner ("+17 YARDS, FIRST DOWN", "THROWN AWAY", "TOUCHDOWN"), a broadcaster line
   ("R. White runs up the middle: 4 yards, clock stopped"), **Win chance 96% -> 100%**, the grade line(s) for the
   pre-snap choice and the play call, the explanation, the share of today's players who made the same call, and any
   opponent timeout ("Timeout, Carolina (1 left). The clock is stopped at 2:07").

## Clock rules (NFL; their RULE_BOOK.nfl and constants)
- 15:00 quarters, two-minute warning at 2:00 of each half; 3 timeouts a half.
- Out of bounds stops the clock until the snap inside the last 2:00 of the first half and the last 5:00 of the
  second; otherwise the clock restarts on the ready signal.
- Incomplete pass, spike, score, change of possession, timeout: clock stops. First downs do **not** stop it.
- 10-second runoff rule inside 1:00 (only with a running clock stopped by the offense's foul/injury).
- Spike: about 1 s of play, the line-up takes 7-12 s ("fire drill") when the clock is running.
- Kneel: 1.5 s of play, then 38-40 s run off if the defense has no timeout.
- Opponent timeouts: the defense uses its timeouts when trailing late, after in-bounds plays.
- Seconds between snaps with the clock running (their tempo tables; our nflverse check: hurry-up median 25 s snap to
  snap, huddle 37 s, milking 44 s, spike 15 s).
- Untimed down: a half can't end on a defensive foul.
- Overtime: the 2025 NFL rules (10:00 regular season, both teams get a possession, 2 timeouts; playoffs 15:00).

## How outcomes are rolled
- Every snap is a **real NFL play of the same call drawn from a library of ~160k-224k plays**, bucketed by field
  zone (edges 3/9/20/39/59/79/99), yards to go (2/5/10/99), and call; with the defense's call tilting the draw
  (run vs loaded box worse, deep vs blitz better/worse, repeat calls lose value: REPEAT_S).
- Kick models: FG make by distance (logistic, long-kick penalty past 52), XP 95.8%, two-point 47%, onside 6.5%,
  punts and kickoffs drawn from real ones (2025 touchback at the 35).
- Team strength comes from the real lineup's ratings and the spread.

## Grading and win chance
- Before showing the result, each option you had is simulated to the end of the game (600 rollouts; the top 4
  again with 3,000), with the same seeds for every option. Your call's **cost = best option's win chance - yours**,
  counted only if the gap is beyond the simulation's noise and at least 0.5 points.
- Colours: **green** (best, or within 0.5 points), **yellow** "close" (< 2), **orange** "costly" (< 5), **red**
  "a big miss". Glyphs ✓ ≈ ! ✗. "A good call that didn't work is still a good call."
- The explanation names the better call and how often NFL play-callers make it there.

## End of the drive / day
- The game plays to the final gun: after your score the other team gets the ball and **you call the defense**
  each snap; onside kicks, two-point tries and overtime when it happens.
- The end screen: final score and W/L, a strip of every call's grade, **"YOU VS <REAL COACH>"** (his result, and his
  real first call: "In the real game, Todd Bowles called RPO, weak side here; they ran out the clock"),
  **"COACHED LIKE <NFL HEAD COACH>"** with the reason ("Like him, you went for it on 1 of 1 fourth downs (most
  play-callers: 0)"), the **score 0-100 = percentile vs simulated NFL play-callers, calls and result**
  ("better than 81% of NFL play-callers"), the rank among today's players, "What cost the most" (the costliest
  call), a breakdown, share and challenge buttons.
- Percentile: 6,000 simulated play-callers pick each decision from the NFL frequency of each option there, at a
  random skill (sharp to loose), and play the result out from the starting win chance minus their total cost; a win
  is worth ~15-20 points (RESULT_W). Score = share of them you beat. A loss caps it below the pass mark.
- Coach comparison: four tendencies (pass rate, deep share, going for it on 4th, going for two), each measured
  against what NFL play-callers do in the same spots, standardized; the nearest head coach (weighted distance,
  coaches with enough late-game snaps) is "coached like".

## Defensive calls
- Blitz ("send extra rushers"), Load the box ("stop the run"), Play it soft ("drop seven into coverage"); also a
  timeout for the defense. The opponent's offense is a real-tendency play-caller.

## Survivor (theirs; ours is Daily only, owner 11-30)
- Random real fourth quarters back to back ("Win to stay alive"); one loss ends the run; the count of wins is the
  score, with your best kept. A spot isn't repeated until the pool runs out. (Their Pro version sells an extra life.)

## Other pieces
- Play-by-play panel (collapsible), speed toggle (1x, faster, skip with a tap or Space), the grading colour scale
  ("worse - better") on the field, a "start over" on the daily, a first-visit tour.

## What we built (FINAL DRIVE)
- The same snap flow, call list, clock rules, grading scale, rollout grading, percentile and coach comparison.
- Ours: the name, the Build-A-Player screens and copy, the curated drive set from nflverse (2021-2026), our own
  outcome model (nflverse rates and yardage quantiles per call, our defense tilt, no player library), and **the twist:
  the QB is the player's own build** from the normal QB build flow; its ratings move sacks, scrambles, completions,
  picks, fumbles, deep-ball reach and sneak/keeper success.

## Where it lives in the code
- Engine and rules: `src/lib/finalDrive/engine.js` (NFL clock, downs, scoring, kicks, overtime, the QB build's
  effects, the defense and its looks, the engine's own play-caller). Game loop: `game.js`. Grading, percentile and
  coach match: `grade.js`. Pass routes: `plays.js`. Booth lines: `say.js`. Device storage and pay: `store.js`.
- Data: `src/data/final-drives.js` (666 real drives, 2021-2026, playoffs included) and `src/lib/finalDrive/calib.js`
  (nflverse rates, yardage quantiles, NFL play-callers' tendencies, 47 head coaches), rebuilt with
  `scripts/final-drive/extract.mjs` + `build-data.mjs` from nflverse files.
- Checks: `node scripts/final-drive/check.mjs` (rules over thousands of random games, the build's effect, two-point
  rates, grading sanity), `best-calls.mjs` (no call is the answer everywhere), `spot.mjs` (one spot's win chance).
- Screen: `src/components/finalDrive/FinalDrive.jsx` (+ `finalDrive.css`); pages `final-drive` and `drive-build`
  (the normal QB build page) in `App.jsx`; Home card in `AppHome.jsx`.

## Not done
- No leaderboard yet: lib/boards.js reads Supabase tables, so a Final Drive board needs a results table (owner-run
  SQL) and a submit path. The day's rank among players needs the same table. Scores are kept on the device for now.

## Their play view (frame captures in ~/Desktop/BAP-Design-Audit/2md-reference/, m-* phone, d-* computer)
- Top-down, vertical, the whole width of the field, the offense going up the screen; about 45 yards in view (the
  length is stretched against the width so the men have room). Yard lines every 5, numbers on both sides, hashes.
- All 22 as round tokens with the number, a pointed rim showing the way each man faces; names under the offense,
  over the defense, none on the linemen. Blue line of scrimmage, yellow line to gain.
- Before the snap: the real formation (5 OL, TE on the line, QB in the gun or under center, RB beside him, receivers
  split, the defense aligned to the look: four down, backers, corners on the wideouts, safeties deep). On a pass
  call the routes are drawn from each man, the target's highlighted; tap a man to throw to him, again for his route.
- The snap (~3-5 s at 1x): the line engages, routes run, coverage turns and runs with them, the throw arcs to the
  catch point, the catch or the breakup, the runner after the catch, pursuit from everyone, the tackle, a word by the
  spot ("TACKLED"). The camera follows the ball. Names come off during the play. Tap or Space skips.

## Ours (FieldView.jsx + lib/finalDrive/sim22.js)
- The same view and information in our look: team-colour tokens with our numbers and names from that day's rosters
  (nflverse), the build's QB under the player's name with the accent ring, our field paint.
- The play is choreographed from the engine's event, never the other way: the carrier is scripted to the yardage
  spot, the tackler picked as the defender who can get there first and steered to arrive on time, the ball held or
  in flight between two spots, everyone else on human speeds with acceleration and no overlapping.
  `node scripts/final-drive/sim22-check.mjs` checks spots, speeds, tackles and 22-man formations over thousands of snaps.
- Daily only (owner 11-30): no Survivor.

## 2min Drill, made ours (owner 11-30: "a little more customized to ours, rename it 2min Drill")
- Name: **2min Drill** wherever it shows (title, hero eyebrow, build HUD, Home card, CONTINUE, the XP toast). Routes
  stay `/2-minute-drill` and `/final-drive`; the code keeps the Final Drive name.
- Look: `--bap-*` tokens, 10px corners on blocks, keys and switches, flat slate panels (inset rule, no top accents),
  the sim kit's score bug over the field (side-colour bars, Anton scores, the clock green while it runs), Career-style
  receiver rows (Anton names, a position chip, the route as a key). The field is Third & Long's turf
  (lib/mg/art.js paintGrass colours, grain, apron, six-foot sideline), painted once a size and drawn through the camera.
- The men: small top-down players (FieldView drawMan): helmet with stripe and cage, pads in the jersey with the trim,
  slim arms that only show past the pads, legs striding with the distance run, the number on the back kept upright,
  facing the way they move and keeping it when they stop; the player's QB on the accent ring.
- The pass game no longer opens with one fixed concept a situation: `plays.js` pickConcept draws from 2-5 real ones
  per down and distance (3rd & short: slant-flat, stick, mesh, spacing; red zone: fade-slant, smash, stick, mesh;
  1st down: dagger, levels, drive, flood, smash; long: four verticals, post-dig, dagger, flood ...), weighted by the
  defense's look, run to the field side for flood/sideline/smash/stick/spacing, sometimes from trips. Seeded by the
  drive, the snap and the look. Flood's back now releases to the flooded side (he aligns there; sim22 `inwardOf` works
  from the ball, not the middle of the field).
- Realism: ball-out times from Next Gen (quick ~2.2 s, intermediate ~2.6, deep ~2.9, play-action ~3.1, boot ~2.9,
  screen ~1.4), receivers at a route runner's pace who run on through the break and settle in the window; sacks
  about 3 s in (quicker on a blitz), scrambles after 2.5-3 s; the line engaged chest to chest (push on a run that
  goes, driven back on a stuffed one; DL shed only when the ball gets to them); hurry-up 16-22 s whistle to snap (25 s
  snap to snap, nflverse); the defense plays prevent on a last snap far out, tightens up and pressures inside the 20,
  blitzes more on 3rd and long; FG misses are called (wide right/left, short on long ones) and the field shows the
  same miss; punts hang ~4.3 s; the booth names the route that was run ("on the drag", "in the flat").
