# UI2: the app's design system

The phone app's UI, rebuilt from the bottom up (owner 12-17). Phase 1 built the system, the dock, the top HUD,
Home and the mode drawer. Phase 2 redoes the other screens with these pieces.

**App only.** Every rule is under `html.is-app`, and every piece is rendered only behind `IS_APP`
(`src/lib/platform.js`). Never gate on `APP_LOOK` or on screen width: the website must not change at any width.
Check it with before/after website screenshots at 390x844 and 1280x800 and a pixel diff.

## Files

| File | What |
| --- | --- |
| `ui2.css` | Tokens and the kit's styles |
| `kit.jsx` | The pieces: SkewButton, Tag, MetalTitle, ChevronKey, EdgeBadge, ChamferCard, DrawerSheet, LabeledSelect, RingAvatar, Podium, RankRow, PinnedCard, and glyphs (Chev, GlyphMenu, GlyphLock) |
| `HudBar.jsx`, `hud.css` | The top HUD (rendered once by `AppTabBar`, on the five tabs) and the dock's styles |
| `Dock.jsx` | The dock's tab (`AppTabBar` uses it in the app) |
| `HomeStage.jsx`, `home-stage.css` | Home: the stage, PLAY / MODE, the sports, the mode drawer |
| `BuildU2.jsx`, `build.css` | The build screen (phase 3A): `SpinKey` (SPIN under the nameplate), `BuildCompleteU2` (the build-complete moment), and the look of the bar, the slot rail, the spin sheet, the stage and the nameplate |
| `popups.css` | The popups a season meets, in the kit with the website's shapes kept (owner 12-18): the team spin / pick (`.tpm-*`), every `OvhSheet` (the build's OPTIONS), Share the Build (`.share-modal`, with SHARE and COPY LINK keys in the app) and Share Season (`.ss-sheet`). Loaded by `modes.js` |
| `KitSheet.jsx` | A page with every piece on it, for screenshots. Nothing imports it |
| `modes.js`, `sim.css`, `career.css` | Phase 3B: the season sim (the sim kit's `sk-*` pieces: football, basketball, soccer, the college seasons), Career (`.cr`) and College (`.cfb-screen`, `.cfbr`) restyled in the kit. These screens are shared with the website, so the look is CSS only, under `html.is-app`; `main.jsx` loads `modes.js` behind `IS_APP`. The one JSX change: SimKit's `SimGrid` uses `SlantTabs` in its app-only tab branch |

## Tokens (`ui2.css`)

- **Upright (owner 12-18: "this new slanted everything doesnt really fit", "lean more towards the website"):**
  `--u2-skew` and `--u2-unskew` are `0deg`, so nothing leans; cards and keys are rounded (`--u2-r` 8px, cards 10px),
  not chamfered. Type follows the website's choices: keys, tabs, tags and small labels in Bebas with tracking
  (`--u2-label`, as `.bap-btn` / `.bap-seg`), titles, names and big numbers in upright Anton (`--u2-display`, as
  `.bap-title` / `.bap-row-title`), sentences in Outfit. Don't bring the slant back without him asking.
- **Type:** `--u2-display` (Anton: titles, numbers, keys), `--u2-label` (Bebas: small caps labels, tabs),
  `--u2-body` (Outfit: names, sentences). Sizes run from `--u2-t-hero` (50) through `--u2-t-1` to `--u2-t-6`.
  `--u2-t-6` is 13px, and nothing is ever smaller.
- **The accent is the Build-A-Player cobalt** (owner 12-18): `--u2-accent`, `--u2-accent-ink`, `--u2-btn-hi` / `--u2-btn-lo`
  (the primary key's gradient), `--u2-on-accent`, `--u2-glow` read the website's `--bap-blue` in every sport.
- **The sport** marks only what stands for the sport: `--u2-sport`, `--u2-sport-ink`, `--u2-sport-hi` / `--u2-sport-lo`,
  `--u2-on-sport`, `--u2-warm` (the stage's light). Used by the sport picker's dots, the sport's name in the mode drawer,
  the floor under Home's figure and the lit dock tab (as on the website). Set from `html.is-bucket` / `is-soccer` /
  `is-baseball` or a `.u2-sport--<id>` wrapper: football jade, basketball orange, soccer the cup-night purple
  (`#2A1496`, ink `#A08CFF`), baseball red.
- **The night:** `--u2-bg`, `--u2-panel` to `--u2-panel-3`, `--u2-line`, `--u2-line-hi`, `--u2-text` to `--u2-text-3`.
  The secondary key is navy steel: `--u2-navy-hi`, `--u2-navy-lo`, `--u2-navy-line`.
- **Metal:** `--u2-metal` (the hero title's brushed silver), `--u2-gold`, `--u2-silver`, `--u2-bronze`, and the ring
  colours.
- **Space:** `--u2-s1` to `--u2-s7` (a 4px base); the gutter is `--u2-gut: 16px`.
- **Shape:** `--u2-cut` (a card's chamfer), `--u2-cut-s`, `--u2-r` (the little rounding a slanted key keeps).
- **Motion:** `--u2-ease` and `--u2-press`.
- **The HUD's height:** `--u2-hud-h` (64px, below the safe area). While the HUD is up, `html.u2-hud-on` is set.

## Rules

1. **Glow only on the primary action.** That is the `SkewButton variant="primary"` (PLAY, the screen's one main
   key), the drawer's handle, and the lit dock tab's plate. Nothing else glows. Depth comes from lighting (the stage)
   and from weight (hard drop shadows), not from boxes.
2. **One primary key per screen**, visible without scrolling. Everything else is `secondary` (navy) or `ghost`.
3. **Metal only on hero titles** (`MetalTitle`): one per screen, at most.
4. **No always-on loops.** A glow may breathe while a screen first shows: add `breathe` to the key. It carries `.u2-fx`,
   and `lib/fxPause.js` rests it after 5 s on screen. Motion is for purpose: a press sinks, a drawer slides, a title
   swaps in the direction paged, the lit dock plate glides. Reduce Motion (`html.bap-reduce-motion`, the `AppMotion`
   root) turns movement into cuts.
5. **Not the AI look:**
   - No equal card grids. Mode cards are full-width rows (`ChamferCard`).
   - No icon chips in tinted squares, no eyebrow captions over titles, no sentence subtitles.
   - No coloured edge bars on panels. A card's short accent rule under its name is the one exception.
   - No purposeless gradients. Every gradient is a light (a key's lit top, the stage's lamps) or a metal.
6. **Words:**
   - Label the player by username, or "Guest". Never "You".
   - Write like broadcasters do. Use no league marks or team nicknames (`lib/appTerms.js`) and no em dashes.
   - A `line` on a card is a true state ("7 playing", "Week 4 with ..."), and it shows only when there is one.
7. **Reuse.**
   - `CoinPill` (the HUD restyles it with `.u2-coin`), `AvatarBadge` and `NameTag` (the cosmetics carry over),
     `juice.js` `sfx` / `haptic`, and `Sheet.jsx`'s drag (`DrawerSheet` uses `useSheetDrag` and `sheetMotion`).
   - A mode's art is the game's own piece from its Home card (`GavelArt`, `DriveArt`, `TeamRow`, the Salary Cap
     board).
8. **Never spill out of the frame.** Long names size down to fit instead of using an ellipsis (Home's title is sized by
   its length). A card's art sits in its own clipped window. Test the longest real string (`COLLEGE BASKETBALL`).

## Pieces

- `SkewButton({ variant: 'primary'|'secondary'|'ghost', size: 'sm', tag, breathe, onClick })`: haptics on press.
  `tag` puts a slanted NEW plate on its corner.
- `MetalTitle({ as, style, children })`.
- `ChevronKey({ dir: 'left'|'right', label, onClick })`: the stage's big arrows.
- `EdgeBadge({ side: 'left'|'right', icon, title, value, pip, hot, label, onClick })`: an angled tab docked to the
  screen's edge for an event, a pass tier or an offer. Put it inside a container placed at the edge (`left: 0` /
  `right: 0`). `hot` means there is something to claim now.
- `ChamferCard({ title, line, art, tag, on, locked, onClick })`: a mode card 104px tall. The art goes in a slanted
  window on the right. `on` marks the picked one: an accent rim, an inner rim and a warm wash.
- `DrawerSheet({ open, onClose, title, accent, bodyRef, children })`: slides up, with a notched top edge and the handle
  in the notch. Drag the handle or the header down, or tap the veil, to close it. It portals to `<body>`.
- `LabeledSelect({ label, value, on, onClick })`: a tiny label over a big value. `on` gives it the accent outline.
  Add `u2-select--wide` for a full-width one with a bigger value.
- `RingAvatar({ name, size, ring, metal, self, cos, uid })`: initials, or the player's avatar, inside a thick ring.
- `Podium({ rows, fmt, unit })`: `rows[0..2]` are 1st, 2nd and 3rd, drawn 2-1-3 on metal blocks.
- `RankRow({ rank, name, pts, me, onClick })`.
- `PinnedCard({ title, line, action })`: sticks to the bottom of its scroller (SIGN IN, the player's own rank).

## The shell

- **Dock** (`AppTabBar`): the bar keeps its `ovh-tabbar` class, so dock-away and the tutorial still find it, and adds
  `u2-dock`. The tabs are SHOP, DAILY, HOME, RANKS and PROFILE, the same destinations as before.
- **HUD** (`HudBar`): on Home, Shop, Daily, Ranks and Profile, with nothing over them. It holds the avatar (it opens
  the profile), the name, `LV. n` with its slanted bar, the coins (they open the Shop's coins), and the menu key (the
  More sheet, `AppMenu`).
  - `html.u2-hud-on` pushes the tab screens' content under the HUD (`hud.css`).
  - `html.u2-hud-solid` puts a night band behind the HUD where a page scrolls under it.
  - Phase 2: when you rebuild a tab screen, start its content at `calc(var(--safe-top) + var(--u2-hud-h))`, and drop
    the screen's own coin pill and settings key.

## Preview the app in the browser

`IS_APP` comes from Capacitor's `isNativePlatform()`, which reads `window.webkit.messageHandlers.bridge` (iOS) or
`window.androidBridge`. On the dev server (localhost:5199):

1. Open a CDP tab on `about:blank`.
2. Before navigating, run `Page.addScriptToEvaluateOnNewDocument` with
   `window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };`.
3. For the notch's insets, also add `document.documentElement.classList.add('sim-notch')` on `DOMContentLoaded`.
   This gives `--safe-top` 37px and `--safe-bottom` 34px.
4. Navigate to `/home`, `/bucket/home` or `/soccer/home`.

`main.jsx` then sets `html.is-app`, and the app's whole shell runs. "X plugin is not implemented on ios" errors in the
console are expected, because the native plugins aren't there. Test at 390x844 and 360x780, with real touch input
(`Input.dispatchTouchEvent`): taps, swipes on the stage, and drags in the drawer.

The kit page: in that tab, run `import('/src/components/app/ui2/KitSheet.jsx').then(m => m.mount())`.
`mount('bucket')` or `mount('soccer')` shows the other colours.

## The build screen (phase 3A)

Every sport's spin and build page in the app (`.game-layout.ag-drop`). The pieces are the shared ones (Navbar, DropBar,
DropSheet, SpinScreen, Silhouette, BuildFooter); `build.css` restyles them under `html.is-app`, and the JSX additions are
behind `IS_APP`, so the website's build screen is untouched.

- **The bar** (`.u2b-bar` on Navbar, CFBNav and CBBNav, on the build pages only): the back key, the position and its
  players as the title, the grades switch.
- **The slot rail** (DropBar): a slanted plate a slot; a grade lands on it in its colour. Tap or pull it to drop the reels.
- **SPIN** (`SpinKey`, in BuildFooter's actions while the build is open): the screen's one primary key. It opens the sheet
  and presses the spin panel's own SPIN (hidden in the app), so the panel keeps every mode's rules. While a drafted player
  waits it reads PICK A TRAIT (or RESPIN), on the navy key. Once the build is complete, SIMULATE is the primary key.
- **The sheet**: the reels in slanted frames with the line lit in the accent, a band of light running while they turn, a
  flash as each lands; the drafted player on a plate in his team's colour; the traits as slanted plates. Reel skins from
  the shop keep their own look.
- **Build complete**: the app plays the website's quick reveal (AppBuildTray `BuildComplete`, owner 12-18: "the overall
  reveal animation is better on web, use that one"): OVERALL on its tab, the number rising into a tile in the tier's
  colour, the build's name on the plate, with a heavy haptic as it lands. `BuildCompleteU2` is no longer used.
