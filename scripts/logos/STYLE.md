# Letter marks: the format

32 marks, one per NFL team: its code (the `short` in `src/data/nfl-teams.js`) in one format, built by
`node scripts/logos/build.mjs` into `public/logos/letters/<CODE>.svg`. The owner (2026-12-13), after a first pass where
every team had its own idea: "too stylized and specific to team: subtle details and a consistent format, easy to read."
That first pass is in git (commit "Letter marks, first pass").

- **Letters**: the kit's block alphabet (`src/lib/letterMark.js`: our own, straight lines and 45-degree corners, no font),
  untouched, leaning 10 degrees. Three letters at one size, two letters at a larger one.
- **Colour**: the letters in the team's colour; a white keyline and a dark edge round the whole word (white reads on the
  app's dark, the edge on white); counters take the keyline.
- **The one detail**: a bar under the word in the team's second colour, broken once near its front end.
- No logo, mascot, symbol or wordmark of any team or league, and nothing drawn from one.
- `viewBox="0 0 512 512"`, transparent, paths only, about 1.6 KB each. Colours per team are the table in src/lib/letterMark.js.
- Look at the set: `node scripts/logos/sheet.cjs <out.png>` (every mark big and small, on dark and on white).
- **NBA** (`src/lib/letterMarkNba.js`, `node scripts/logos/build-nba.mjs` into `public/logos/letters/nba/`, sheet `node scripts/logos/sheet-nba.mjs <out.png>`):
  the same marks with one basketball touch: the bar has round ends and its break near the front end is a ball, a round
  dot in the second colour. Two wide letters (MEM, GSW, WAS) scale the whole mark down to stay on the canvas.
- **Soccer** (`src/lib/soccerLetterMark.js`, `node scripts/logos/build-soccer.mjs` into `public/logos/letters/soccer/`, sheet
  `node scripts/logos/sheet-soccer.mjs <out.png>`): upright letters with eased corners (shirt lettering) on a round-cornered
  plate, and a supporters' scarf in place of the bar: blocks of the club's second colour knitted into a band of the
  letters' colour, a three-strand fringe at each end. White and black-and-white clubs knit white stripes.
- **Baseball** (`src/lib/letterMarkMlb.js`, `node scripts/logos/build-mlb.mjs` into `public/logos/letters/mlb/`, sheet
  `node scripts/logos/sheet-nba.mjs <out.png> public/logos/letters/mlb`): the football marks with one baseball touch: the
  bar, broken near its front end as football's, is stitched: a white bed with a row of red seam stitches pointing to the
  front. Colours from `src/data/mlb-teams.js`; a pale second colour (silver, sand, powder blue) gives the bar the club's colour.
