# Letter marks: the family's rules

32 marks, one per NFL team: its code (the `short` in `src/data/nfl-teams.js`: KC, GB, NE, NO, SF, TB, LV are two letters, the
rest three) as a designed wordmark. They stand in for a team's logo, so each has to read as that team from its letters, its
colours and one idea of its own, and all 32 have to read as one set. Sports, NFL broadcast and tech in feel.

## Not a copy
- No league or team logo, and nothing traced or redrawn from one: no horseshoe, star, fleur-de-lis, bolt in the team's shape,
  bird or cat head, helmet, horns, sword, flag, arrowhead, shield or lettering from a real logo or wordmark.
- No font. The letters come from `scripts/logos/kit.mjs` (our own block alphabet: straight lines and 45-degree corners) and
  are reshaped by hand. No `<text>`.
- The team's idea is abstract: speed, flight, steel, storm, a charge, a wave, heat, a claw mark, a ridge line, a stripe
  rhythm. Say it with cuts, notches, slashes, a stretched or joined stroke, a bar, and colour. Never a picture of a thing.

## The canvas
- `public/logos/letters/<CODE>.svg`, `viewBox="0 0 512 512"`, transparent background, nothing outside the 16-496 box.
- Only `<svg> <defs> <clipPath> <g> <path> <polygon> <rect>`. No text, images, filters, gradients, masks, scripts, external
  references or CSS classes. Under 6 KB. Coordinates to one decimal.
- It is shown from 200 px down to 24 px, on the app's near-black (`#0b0d10`) and on white. It must read on both.

## The letters (what makes them one family)
- Start from `word(code)` in the kit and keep its cap height, stem weight and corner size (`SIZE` in the kit: three letters
  h 232, s 48, c 30; two letters h 256, s 56, c 34). Letter widths and spacing are yours.
- The slant is the kit's: 10 degrees forward, on the group (`place()` gives the transform). Every mark leans the same.
- Straight lines only. Corners are square or cut at 45 degrees (or along the 10-degree slant). No curves, no rounded corners.
- Every stroke of a letter stays at least 30 units thick after your cuts, and every counter at least 16 wide, or it
  closes up at 32 px.

## The layers, back to front (the same recipe in every mark)
1. **Keyline**: the letters' outline, 12 to 14 units outside the fill (the same path stroked at 24 to 28, `stroke-linejoin="miter"`
   `stroke-miterlimit="4"`), in the mark's dark or light edge colour. This is what keeps it readable on any background.
2. **Fill**: the letters, in one colour (the team's primary, or white or a light team colour when the primary is dark and the
   keyline carries the primary). `fill-rule="evenodd"`.
3. **The team's cut** (one idea, the thing that makes it this team's): made inside the letters, in the second colour or as
   a gap. One of: a slash or band crossing all the letters on one line; notches or a split in the strokes; one stroke
   stretched into a tail, a wing or an underline; a stripe rhythm; two letters joined. One idea, done boldly: no more than
   two kinds of detail in a mark.
4. Optional **underscore**: a single bar or a pair of speed lines under or through the letters, in the second colour, following
   the slant. Not on every mark.

## Colour
- The team's two colours from `nfl-teams.js`, plus white `#FFFFFF` and near-black `#0B0D10`. Where the file's second colour
  is black and the team is known for another colour (Seattle's green, Minnesota's gold, the Rams' yellow), you may use that
  one real team colour as the accent: give its hex and why in your report.
- Three colours at most in a mark, counting the keyline.
- Check contrast: the fill against the keyline, and the mark against both backgrounds.

## Each one designed on its own
- No template. A sibling's trick is not yours: within your four, each mark has a different idea, and none reuses the cut of
  another.
- Write the idea in one line before you draw it ("DEN: the E's arms climb like a ridge line, orange on navy"). If the line
  could be about any team, it isn't an idea yet.
- Look at it. Run `node scripts/logos/sheet.cjs <out.png> CODE CODE CODE CODE` and read the image: big, 64, 32 and 24 px,
  dark and light. Fix what closes up, what tilts, what reads as a different letter. Do this several times.

## Building one
Write a small build script per mark, `scripts/logos/marks/<CODE>.mjs`, that imports the kit, edits the contours (move
points, add points, split or join polygons, subtract a band with a `<clipPath>`), and writes the SVG. Keep the script: it
is the source. `node scripts/logos/marks/<CODE>.mjs` must rebuild the file.
