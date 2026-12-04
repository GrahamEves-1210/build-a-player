# Ratings sheet

The ratings editor's Google Sheet ("Build-A-Player Ratings") is built from the roster files here.

1. `dump.mjs` (bundle with esbuild, then run with an output path) writes every football and basketball pool to `pools.json`.
2. `build.py <folder holding pools.json and a pylib/ with openpyxl>` writes `Build-A-Player Ratings.xlsx`: one tab per position
   (current, then All-Time), sorted by team then position, letter grades with a dropdown. Size is left out of OL, DL, LB and DB:
   it comes from height and weight there. Kickers (K, after DB) are sorted by team then name.
3. The .xlsx is uploaded to Google Drive, which converts it to a Sheet.

Edits come back by exporting the Sheet and applying the changed grades to `src/data/*.js` on main and app.

## The Sheet is the source (owner, 2026-12-03)

Whatever is in the Sheet is what the game should have, rosters included, applied without asking and reported after.
Rows are matched by tab + player name (not team), so:

- **Team changed:** a roster move. The player keeps his grades and moves to that team (his card goes with him).
- **New row:** a new player (Team, Pos where the tab has it, Player, grades). His ESPN headshot is added; no photo means initials.
- **Removed:** right-click the row, Delete row; the player comes out of the game.
- **New player:** type him in a row at the bottom. When the Sheet is applied, each tab is re-sorted by Team (sortRange on column A), so he lands with his team and any blank rows drop out of the way.
- The current tabs have dropdowns for Team, Pos and every grade down to row 999, so a new row at the bottom gets them too.
- Two players with the same name on one tab are told apart by team.

Every card is checked to still be spinnable after moves and removals.
