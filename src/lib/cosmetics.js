import { PASS_ITEMS } from './pass'
import { CBB_LIVE } from './cbbLive'
import { HS_LIVE } from './hsLive'
const HS_GATE = HS_LIVE ? {} : { vault: true }
import { FRANCHISE_LIVE } from './franchiseLive'

// The shop's catalog (app): everything you can buy with coins, earn from
// achievements, or unlock with BAP Pro or the Builder Pass. Pure data — prices, rarity, what each
// item looks like (CSS classes in app-shop.css, glyphs in NameTag.jsx, victory
// effects and sounds in juice.js).
//
//   slot     avatar · nameColor · nameFx · plate · winFx · winSound · court · reel · entrance · stage
//   rarity   0 common · 1 rare · 2 epic · 3 legendary
//   pro      BAP Pro members only (the Pro Vault)
//   pass     on a Builder Pass track (lib/pass.js PASS_ITEMS): claimed there, never sold
//   vault    kept back for a future season's rewards: not sold (owners keep theirs)
//   ach      an achievement reward — never sold
//   streak   a login-streak reward (days) — never sold
//   cup      a Weekly Cup reward (a top-10 week) — never sold
//   fresh    shows a NEW tag in the Shop through that day (YYYY-MM-DD)
//   bundle   comes only with a real-money bundle (lib/xmasBundle.js); vault too, so it's never sold and shows once owned

export const SLOTS = [
  { id: 'avatar',    label: 'Avatars',      short: 'AVATAR' },
  { id: 'nameColor', label: 'Name Color',   short: 'COLOR' },
  { id: 'nameFx',    label: 'Name FX',      short: 'EFFECT' },
  { id: 'plate',     label: 'Nameplates',   short: 'PLATE' },
  { id: 'winFx',     label: 'Victory FX',   short: 'VICTORY' },
  { id: 'winSound',  label: 'Victory Sound', short: 'SOUND' },
  { id: 'court',     label: 'Courts',        short: 'COURT' },
  { id: 'reel',      label: 'Reel Skins',    short: 'REEL' },
  { id: 'entrance',  label: 'Entrances',     short: 'ENTRANCE' },
  { id: 'stage',     label: 'Build Stages',  short: 'STAGE' },
]
// The slots in two groups, by where they show: on your name and card, or while you play.
// The Shop's sections and the Locker's headings both follow these.
export const SLOT_GROUPS = [
  { id: 'profile', label: 'Profile', note: 'On your name and card', slots: ['avatar', 'nameColor', 'nameFx', 'plate'] },
  { id: 'ingame', label: 'In Game', note: 'While you play', slots: ['stage', 'winFx', 'winSound', 'entrance', 'court', 'reel'] },
]
export const RARITY = [
  { id: 0, name: 'Common',    color: '#9fb3a8' },
  { id: 1, name: 'Rare',      color: '#4ea8ff' },
  { id: 2, name: 'Epic',      color: '#b678ff' },
  { id: 3, name: 'Legendary', color: '#f2c94c' },
]
// What everyone starts with (free, always owned)
export const DEFAULTS = { avatar: null, nameColor: null, nameFx: null, plate: null, winFx: 'fx-confetti', winSound: 'snd-badge',   /* (Badge Pop, owner 12-17: the Air Horn was everyone's default and is retired) */
   court: 'ct-blacktop', reel: null, entrance: null, stage: 'stg-blueprint' }

const it = (slot, id, name, rarity, price, extra = {}) => ({ slot, id, name, rarity, price, ...extra })

// ── Avatars: a glyph on a colorway ───────────────────────────────────────────
// glyph: football basketball helmet crown flame bolt star trophy medal ring
//        target shield coin podium whistle hoop clipboard versus runner dunker mono (your initial)
const AV = [
  it('avatar', 'av-pigskin',   'Pigskin', 0, 350, { glyph: 'football', pal: 'mint' }),
  it('avatar', 'av-rock',      'The Rock', 0, 350, { glyph: 'basketball', pal: 'sunset' }),
  it('avatar', 'av-north',     'North Star', 0, 400, { glyph: 'star', pal: 'ice' }),
  it('avatar', 'av-jolt',      'Jolt', 0, 400, { glyph: 'bolt', pal: 'royal' }),
  it('avatar', 'av-bullseye',  'Bullseye', 0, 500, { glyph: 'target', pal: 'crimson' }),
  it('avatar', 'av-wall',      'The Wall', 0, 500, { glyph: 'shield', pal: 'onyx' }),
  it('avatar', 'av-playbook',  'Playbook', 0, 550, { glyph: 'clipboard', pal: 'turf' }),
  it('avatar', 'av-whistle',   'Whistle', 0, 550, { glyph: 'whistle', pal: 'silver' }),
  it('avatar', 'av-helmet',    'Lid', 0, 600, { glyph: 'helmet', pal: 'royal' }),
  it('avatar', 'av-hoop',      'Bottom of the Net', 0, 650, { glyph: 'hoop', pal: 'sunset' }),
  it('avatar', 'av-royalty',   'Royalty', 1, 1400, { glyph: 'crown', pal: 'violet' }),
  it('avatar', 'av-heatcheck', 'Heat Check', 1, 1600, { glyph: 'flame', pal: 'lava' }),
  it('avatar', 'av-podium',    'Podium Finish', 1, 1600, { glyph: 'podium', pal: 'gold' }),
  it('avatar', 'av-hardware',  'Hardware', 1, 1700, { glyph: 'trophy', pal: 'ice' }),
  it('avatar', 'av-rivalry',   'Rivalry Week', 1, 1800, { glyph: 'versus', pal: 'crimson', vault: true }),
  it('avatar', 'av-s1-drive',  'Opening Slam', 3, 0, { glyph: 'dunker', pal: 'gold', anim: 'shine' }),   // Season 1's free level-30 reward
  it('avatar', 'av-bag',       'Secure the Bag', 1, 1900, { glyph: 'coin', pal: 'gold' }),
  it('avatar', 'av-ringchaser','Ring Chaser', 1, 2200, { glyph: 'ring', pal: 'royal' }),
  it('avatar', 'av-medal',     'All-Pro', 1, 2200, { glyph: 'medal', pal: 'mint' }),
  it('avatar', 'av-mono-gold', 'Gold Monogram', 1, 2400, { glyph: 'mono', pal: 'gold' }),
  it('avatar', 'av-inferno',   'Inferno', 2, 5400, { glyph: 'flame', pal: 'inferno', anim: 'flicker' }),
  it('avatar', 'av-storm',     'Thunderstorm', 2, 5800, { glyph: 'bolt', pal: 'storm', anim: 'flash' }),
  it('avatar', 'av-crowned',   'Crowned', 2, 6600, { glyph: 'crown', pal: 'gold', anim: 'shine' }),
  it('avatar', 'av-chrome',    'Chrome Dome', 2, 6200, { glyph: 'helmet', pal: 'chrome', anim: 'shine' }),
  it('avatar', 'av-mono-neon', 'Neon Monogram', 2, 7200, { glyph: 'mono', pal: 'neon', anim: 'pulse' }),
  it('avatar', 'av-glacier',   'Glacier', 2, 6000, { glyph: 'star', pal: 'glacier', anim: 'shine' }),
  it('avatar', 'av-goat',      'G.O.A.T.', 3, 19000, { glyph: 'crown', pal: 'holo', anim: 'holo', vault: true }),
  it('avatar', 'av-galaxy',    'Galaxy Brain', 3, 26500, { glyph: 'star', pal: 'galaxy', anim: 'spin', vault: true }),
  it('avatar', 'av-trophy-gold', 'Lombardi Gold', 3, 23000, { glyph: 'trophy', pal: 'gold', anim: 'shine', vault: true }),
  it('avatar', 'av-pro-diamond', 'Diamond', 3, 17000, { glyph: 'mono', pal: 'diamond', anim: 'shine', pro: true }),
  it('avatar', 'av-pro-blackgold', 'Black & Gold', 2, 5000, { glyph: 'crown', pal: 'blackgold' }),
  it('avatar', 'av-dynasty',   'Dynasty',        3, 0, { glyph: 'ring', pal: 'holo', anim: 'holo', ach: 'rings5' }),
  it('avatar', 'av-perfect',   'Perfect Season', 3, 0, { glyph: 'shield', pal: 'gold', anim: 'shine', ach: 'perfect' }),
  it('avatar', 'av-streak',    'Lit',            2, 0, { glyph: 'flame', pal: 'gold', anim: 'flicker', streak: 7 }),
  it('avatar', 'av-cup',       'Cup Contender',  3, 0, { glyph: 'trophy', pal: 'holo', anim: 'holo', cup: true }),

  // The illustrated ones: a character or a scene on a colorway (art: a drawing in
  // components/app/avatarArt.jsx, its own chunk). The Rare ones at the top of the
  // price list each have one short moment (avatarArt.css), played once, never looped.
  // Four are sold; the vault ones are held for the next Builder Pass (not sold, not
  // worn by lobby bots: put them on a track in lib/pass.js)
  it('avatar', 'av-foam',      'No. 1 Fan', 0, 350, { art: 'foam', pal: 'violet' }),
  // av-topdog: redraw before using (the face reads creepy)
  it('avatar', 'av-topdog',    'Top Dog', 0, 350, { art: 'topdog', pal: 'royal', vault: true }),
  it('avatar', 'av-bench',     'Bench Mob', 0, 400, { art: 'bench', pal: 'violet', vault: true }),
  it('avatar', 'av-nachos',    'Extra Cheese', 0, 400, { art: 'nachos', pal: 'crimson', vault: true }),
  it('avatar', 'av-icebath',   'Ice Bath', 0, 450, { art: 'icebath', pal: 'ice', vault: true }),
  it('avatar', 'av-rallycap',  'Rally Cap', 0, 450, { art: 'rallycap', pal: 'crimson', vault: true }),
  it('avatar', 'av-topbins',   'Top Bins', 0, 450, { art: 'topbins', pal: 'turf', vault: true }),
  it('avatar', 'av-seeds',     'Dugout Seeds', 0, 500, { art: 'seeds', pal: 'turf', vault: true }),
  it('avatar', 'av-keeper',    'Safe Hands', 0, 500, { art: 'keeper', pal: 'violet', vault: true }),
  it('avatar', 'av-mascot',    'Mascot', 0, 500, { art: 'mascot', pal: 'gold', vault: true }),
  it('avatar', 'av-coach',     'Play Caller', 0, 550, { art: 'coach', pal: 'mint' }),
  it('avatar', 'av-hattrick',  'Hat Trick', 0, 550, { art: 'hattrick', pal: 'mint', vault: true }),
  it('avatar', 'av-zebra',     'Flag on the Play', 0, 600, { art: 'zebra', pal: 'crimson', vault: true }),
  it('avatar', 'av-camera',    'Highlight Reel', 0, 600, { art: 'camera', pal: 'onyx', vault: true }),
  it('avatar', 'av-ankles',    'Ankle Breaker', 0, 600, { art: 'ankles', pal: 'royal' }),
  it('avatar', 'av-trenchdog', 'Underdog', 0, 650, { art: 'trenchdog', pal: 'royal' }),   // (id from its first look, Trench Dog)
  it('avatar', 'av-batflip',   'Bat Flip', 1, 1400, { art: 'batflip', pal: 'ice', vault: true }),
  it('avatar', 'av-dino',      'Dino Dunk', 1, 1500, { art: 'dino', pal: 'sunset', vault: true }),
  it('avatar', 'av-buzzer',    'Buzzer Beater', 1, 1700, { art: 'buzzer', pal: 'ice', vault: true }),
  it('avatar', 'av-cooler',    'Cooler Dump', 1, 1700, { art: 'cooler', pal: 'turf', vault: true }),
  it('avatar', 'av-pie',       'Walk-Off Pie', 1, 1800, { art: 'pie', pal: 'lava', vault: true }),
  it('avatar', 'av-goatmode',  'Goat Mode', 1, 1800, { art: 'goatmode', pal: 'royal', vault: true }),
  it('avatar', 'av-robo',      'Arm Cannon', 1, 1600, { art: 'robo', pal: 'onyx', vault: true }),
  it('avatar', 'av-bobble',    'Bobblehead', 1, 1600, { art: 'bobble', pal: 'sunset', vault: true }),
  // (gated with high school: held back, not sold, until HS_LIVE)
  // The high school logos (owner 12-18: the Career high school art, in the shop too, all one tier): each in one
  // school's colours (scripts/brand/hs-avatars.mjs makes the pictures)
  it('avatar', 'av-hs-manatee', 'Manatees', 1, 1800, { art: 'hs-manatee', img: '/avatars/hs-manatee.webp', pal: 'turf', ...HS_GATE }),
  it('avatar', 'av-hs-wildcat', 'Lynx', 1, 1800, { art: 'hs-wildcat', img: '/avatars/hs-wildcat.webp', pal: 'violet', ...HS_GATE }),
  it('avatar', 'av-hs-bolt', 'Thunderbolts', 1, 1800, { art: 'hs-bolt', img: '/avatars/hs-bolt.webp', pal: 'royal', ...HS_GATE }),
  it('avatar', 'av-hs-arrowhead', 'Arrows', 1, 1800, { art: 'hs-arrowhead', img: '/avatars/hs-arrowhead.webp', pal: 'crimson', ...HS_GATE }),
  it('avatar', 'av-hs-wave', 'Breakers', 1, 1800, { art: 'hs-wave', img: '/avatars/hs-wave.webp', pal: 'ice', ...HS_GATE }),
  it('avatar', 'av-hs-owl', 'Night Owls', 1, 1800, { art: 'hs-owl', img: '/avatars/hs-owl.webp', pal: 'turf', ...HS_GATE }),
  it('avatar', 'av-hs-tornado', 'Tornadoes', 1, 1800, { art: 'hs-tornado', img: '/avatars/hs-tornado.webp', pal: 'crimson', ...HS_GATE }),
  it('avatar', 'av-hs-pirate', 'Corsairs', 1, 1800, { art: 'hs-pirate', img: '/avatars/hs-pirate.webp', pal: 'sunset', ...HS_GATE }),
  it('avatar', 'av-hs-stallion', 'Stallions', 1, 1800, { art: 'hs-stallion', img: '/avatars/hs-stallion.webp', pal: 'crimson', ...HS_GATE }),
  it('avatar', 'av-hs-tiger', 'White Tigers', 1, 1800, { art: 'hs-tiger', img: '/avatars/hs-tiger.webp', pal: 'sunset', ...HS_GATE }),
  // The Exclusive Christmas Bundle's avatar (lib/xmasBundle.js): never sold alone, shown only once owned
  it('avatar', 'av-xmas-goat', 'Holiday Goat', 3, 0, { art: 'xmasgoat', img: '/avatars/xmas-goat.webp', pal: 'xmas', vault: true, bundle: 'xmas26' }),
]

// ── Name colors ──────────────────────────────────────────────────────────────
const NC = [
  it('nameColor', 'nc-mint',    'Mint', 0, 350),
  it('nameColor', 'nc-ice',     'Ice', 0, 350),
  it('nameColor', 'nc-sky',     'Sky', 0, 350),
  it('nameColor', 'nc-gold',    'Gold', 0, 400),
  it('nameColor', 'nc-crimson', 'Crimson', 0, 400),
  it('nameColor', 'nc-orange',  'Hardwood Orange', 0, 400),
  it('nameColor', 'nc-lime',    'Volt', 0, 500),
  it('nameColor', 'nc-rose',    'Rose', 0, 500),
  it('nameColor', 'nc-violet',  'Violet', 0, 550),
  it('nameColor', 'nc-silver',  'Silver', 0, 550),
  it('nameColor', 'nc-sunset',  'Sunset', 1, 1400),
  it('nameColor', 'nc-ocean',   'Deep Ocean', 1, 1600),
  it('nameColor', 'nc-aurora',  'Aurora', 1, 2000),
  it('nameColor', 'nc-lava',    'Lava', 1, 1800),
  it('nameColor', 'nc-turf',    'Turf', 1, 1400),
  it('nameColor', 'nc-neon',    'Neon', 2, 5400),
  it('nameColor', 'nc-chrome',  'Chrome', 2, 6200),
  it('nameColor', 'nc-prism',   'Prism', 2, 7200),
  it('nameColor', 'nc-holo',    'Holo', 3, 19000, { vault: true }),
  it('nameColor', 'nc-pro-blackgold', 'Black Gold', 2, 4800),
  it('nameColor', 'nc-pro-platinum',  'Platinum', 3, 15500),
  it('nameColor', 'nc-fivetool', 'Color Block',  3, 0, { ach: 'fivetool' }),
  it('nameColor', 'nc-compete',  'Top Bidder', 3, 0, { ach: 'cpwin10' }),
]

// ── Name effects ─────────────────────────────────────────────────────────────
const NFX = [
  it('nameFx', 'nfx-glow',     'Glow', 0, 600),
  it('nameFx', 'nfx-legend',   'Legend',        3, 0, { ach: 'legendtier' }),
  it('nameFx', 'nfx-crown',    'Crowned',       3, 0, { tourney: true }),   // the daily tournament's champion: never sold (lib/progress.js TOURNEY_ITEM)
  it('nameFx', 'nfx-shadow',   'Block Shadow', 0, 550),
  it('nameFx', 'nfx-outline',  'Outline', 0, 600),
  it('nameFx', 'nfx-pulse',    'Pulse', 1, 1600),
  it('nameFx', 'nfx-shimmer',  'Shimmer', 1, 1900),
  it('nameFx', 'nfx-wave',     'Wave', 1, 1800),
  it('nameFx', 'nfx-frost',    'Frost', 1, 2200),
  it('nameFx', 'nfx-neon',     'Neon Flicker', 2, 6000),
  it('nameFx', 'nfx-glitch',   'Glitch', 2, 7200),
  it('nameFx', 'nfx-heat',     'Heat Haze', 2, 6600),
  it('nameFx', 'nfx-electric', 'Electric', 3, 21500, { vault: true }),
  it('nameFx', 'nfx-spotlight','Spotlight', 3, 24000, { vault: true }),
  it('nameFx', 'nfx-pro-aura', 'Pro Aura', 3, 17000, { pro: true }),
]

// ── Nameplates (behind your name) ────────────────────────────────────────────
const PL = [
  it('plate', 'pl-carbon',     'Carbon Fiber', 0, 400),
  it('plate', 'pl-hardwood',   'Hardwood', 0, 400),
  it('plate', 'pl-turf',       'Turf', 0, 400),
  it('plate', 'pl-chalk',      'Chalk Talk', 0, 550),
  it('plate', 'pl-varsity',    'Varsity Stripes', 0, 550),
  it('plate', 'pl-mesh',       'Jersey Mesh', 0, 650),
  it('plate', 'pl-blueprint',  'Blueprint', 1, 1600),
  it('plate', 'pl-marble',     'Marble', 1, 1700),
  it('plate', 'pl-diamond',    'Diamond Plate', 1, 1800),
  it('plate', 'pl-sunset',     'Retro Sunset', 1, 1900),
  it('plate', 'pl-scoreboard', 'Scoreboard', 1, 2300),
  it('plate', 'pl-ice',        'Frozen Tundra', 1, 2200),
  it('plate', 'pl-goldbar',    'Gold Bar', 2, 5800),
  it('plate', 'pl-neongrid',   'Neon Grid', 2, 6600),
  it('plate', 'pl-lava',       'Lava Flow', 2, 7200),
  it('plate', 'pl-stadium',    'Stadium Lights', 2, 8200),
  it('plate', 'pl-galaxy',     'Galaxy', 3, 21500),
  it('plate', 'pl-hof',        'Hall of Fame', 3, 29000, { vault: true }),
  it('plate', 'pl-pro-blackgold', 'Black Gold', 2, 5000),
  it('plate', 'pl-pro-holo',   'Pro Holo', 3, 17000, { pro: true }),
  it('plate', 'pl-perfect',    'Perfect Season',  3, 0, { ach: 'perfect' }),
  it('plate', 'pl-blacktop',   'Blacktop King',   3, 0, { ach: 'bt25' }),
  it('plate', 'pl-allstar',    'All-Star',        3, 0, { ach: 'allstar' }),
]

// ── Victory animations (season titles, awards, wins in live modes) ─────────
const WF = [
  it('winFx', 'fx-confetti',  'Confetti',       0, 0, { free: true }),
  it('winFx', 'fx-streamers', 'Streamers', 0, 700),
  it('winFx', 'fx-snow',      'Snow Globe', 1, 1800),
  it('winFx', 'fx-goldrain',  'Gold Rain', 1, 2300),
  it('winFx', 'fx-shockwave', 'Shockwave', 1, 2600),
  it('winFx', 'fx-fireworks', 'Fireworks', 2, 6000),
  it('winFx', 'fx-lightning', 'Lightning', 2, 7800),
  it('winFx', 'fx-spotlights','Spotlights', 2, 7000),
  it('winFx', 'fx-flames',    'Flame Burst', 3, 21500, { vault: true }),
  it('winFx', 'fx-lasers',    'Laser Show', 3, 30000, { vault: true }),
  it('winFx', 'fx-pro-supernova', 'Supernova', 3, 19000, { pro: true }),
]

// ── Victory sounds ───────────────────────────────────────────────────────────
const WS = [
  it('winSound', 'snd-fanfare',   'Brass Fanfare', 1, 1600),
  it('winSound', 'snd-drumline',  'Drumline', 1, 1900),
  it('winSound', 'snd-organ',     'Organ Charge', 1, 2000),
  it('winSound', 'snd-cannon',    'Cannon Blast', 2, 7200),
  it('winSound', 'snd-train',     'Train Horn', 2, 7800),
  it('winSound', 'snd-badge',     'Badge Pop', 0, 0, { free: true }),   // everyone's victory sound until another is equipped (owner 12-17)
  it('winSound', 'snd-zoom',      'Zoom By', 1, 1700),
  it('winSound', 'snd-shutter',   'Photo Finish', 1, 1800),
  it('winSound', 'snd-strike',    'Strike', 1, 2200),
  it('winSound', 'snd-nope',      'Not In My House', 1, 2400),
  it('winSound', 'snd-bell',      "Winner's Bell", 2, 4800),
  it('winSound', 'snd-rocket',    'Free Fall', 2, 6600),
]

// ── Courts: the floor Blacktop is played on (every design shares the same lines,
// so the players' spots line up on each). img: the court; thumb: the shop card.
const ct = (id, name, rarity, price) => it('court', id, name, rarity, price, { img: `/courts/${id}.webp`, thumb: `/courts/thumbs/${id}.webp` })
const CT = [
  // one rarity a group, so the colours group them: the free Blacktop, the seasons
  // (Rare), the cities (Epic), the rest (Legendary). The shop sorts them the same way.
  it('court', 'ct-blacktop', 'Blacktop', 0, 0, { free: true, img: '/court-blacktop1.webp', thumb: '/courts/thumbs/ct-blacktop.webp' }),
  ct('ct-alley', 'Spring', 1, 5000),
  ct('ct-ivy', 'Summer', 1, 5000),
  ct('ct-snow', 'Winter', 1, 5000),
  ct('ct-overcast', 'NYC', 2, 9000),
  ct('ct-midnight', 'London', 2, 9000),
  ct('ct-autumn', 'Chicago', 2, 9000),
  ct('ct-nightrain', 'Tokyo', 2, 9000),
  ct('ct-redzone', 'Shanghai', 2, 9000),
  ct('ct-harbor', 'Pier', 2, 9000),
  ct('ct-carnival', 'Rio', 2, 9000),
  ct('ct-goldenhour', 'Honolulu', 2, 9000),
  ct('ct-tropic', 'Miami', 2, 9000),
  ct('ct-oldstone', 'Olympus', 2, 9000),
  ct('ct-retro', 'Los Angeles', 2, 9000),
  ct('ct-warehouse', 'Warehouse', 3, 16000),
  ct('ct-checker', 'Checkerboard', 3, 16000),
  ct('ct-neon', 'Neon Circuit', 3, 16000),
  ct('ct-marble', 'Emerald Marble', 3, 16000),
  ct('ct-space', 'Deep Space', 3, 16000),
]

// ── Build stages: the backdrop behind the figure on the build screen (components/app/StageBackdrop.jsx draws each,
// per sport). The Blueprint is the default (owner 12-16); the Stadium is the photo the stage had before it, owned by
// every account (owner 12-17: "already unlocked for users, the old one"); the Chalkboard is sold.
const STG = [
  it('stage', 'stg-blueprint', 'Blueprint', 0, 0, { free: true }),
  it('stage', 'stg-stadium',   'Stadium', 0, 0, { free: true, fresh: '2026-12-31' }),
  it('stage', 'stg-chalk',     'Chalkboard', 1, 4000, { fresh: '2026-12-31' }),   // (scripts/brand/stage-chalk.mjs)
  // the Exclusive Christmas Bundle's stage (lib/xmasBundle.js; scripts/brand/stage-xmas.mjs): never sold alone
  it('stage', 'stg-xmas',      'Christmas Night', 3, 0, { vault: true, bundle: 'xmas26' }),
]

// ── Reel skins: the look of the spin reels on the build screen (app-shop.css .rs-*)
const RS = [
  it('reel', 'rs-carbon',   'Carbon', 0, 450),
  it('reel', 'rs-hardwood', 'Hardwood', 0, 500),
  it('reel', 'rs-ice',      'Frostbite', 1, 1600),
  it('reel', 'rs-ember',    'Ember', 1, 1800),
  it('reel', 'rs-chrome',   'Chrome', 1, 2000),
  it('reel', 'rs-gold',     'Gold Rush', 2, 6000),
  it('reel', 'rs-neon',     'South Beach', 2, 6600),
  it('reel', 'rs-vegas',    'Vegas Lights', 3, 18000),
  it('reel', 'rs-holo',     'Holo', 3, 21000, { vault: true }),
  it('reel', 'rs-wildfire', 'Wildfire', 3, 0, { streak: 21 }),
]

// ── Lobby entrances: plays once on your seat when you join a Compete or Blacktop
// lobby, for everyone in it (app-shop.css .ent-*)
const EN = [
  it('entrance', 'ent-confetti', 'Confetti Cannon', 0, 600),
  it('entrance', 'ent-smoke',    'Smoke Machine', 1, 1600),
  it('entrance', 'ent-spot',     'Spotlight', 1, 1900),
  it('entrance', 'ent-frost',    'Cold Front', 1, 2000),
  it('entrance', 'ent-pyro',     'Pyro', 2, 6200),
  it('entrance', 'ent-thunder',  'Thunder', 2, 7000),
  it('entrance', 'ent-glitch',   'Glitch In', 2, 7200),
  it('entrance', 'ent-fire',     'Ring of Fire', 3, 19000),
  it('entrance', 'ent-carpet',   'Red Carpet', 3, 20000),
  it('entrance', 'ent-eternal',  'Eternal Flame', 3, 0, { streak: 60 }),
]

// ── Unlocks: not looks, features. Sandbox in Career and in Squad Builder, bought one
// mode at a time (the switch is on the build screen; turning it on asks to buy)
export const UNLOCK_PRICE = 8000   // (10,000 until 2026-11-12; no refunds for earlier buyers: the owner)
const UL = [
  it('unlock', 'sandbox-career', 'Career Sandbox', 3, UNLOCK_PRICE, { unlock: true, mode: 'Career' }),
  it('unlock', 'sandbox-squad', 'Squad Builder Sandbox', 3, UNLOCK_PRICE, { unlock: true, mode: 'Squad Builder' }),
  it('unlock', 'sandbox-cfb', 'College Football Sandbox', 3, 4000, { unlock: true, mode: 'College Football' }),
  // (College Basketball's is in the Shop only once the mode is: lib/cbbLive.js)
  ...(CBB_LIVE ? [it('unlock', 'sandbox-cbb', 'College Basketball Sandbox', 3, 4000, { unlock: true, mode: 'College Basketball' })] : []),
  // (Franchise took Squad Builder's place on football's Home: a Squad Builder Sandbox owns this one too, OWNED_AS)
  ...(FRANCHISE_LIVE ? [it('unlock', 'sandbox-franchise', 'Franchise Sandbox', 3, 8000, { unlock: true, mode: 'Franchise' })] : []),
]
// Owning any of these ids is owning the unlock: a rename (Squad Builder replaced the road mode, whose Sandbox
// players had already bought), and Franchise's, which comes with Squad Builder's (bought before or after)
export const OWNED_AS = { 'sandbox-squad': ['sandbox-takeover'], 'sandbox-franchise': ['sandbox-squad', 'sandbox-takeover'] }

// Prices: the numbers above are each item's weight (the showier, the higher).
// What it costs bends that down (a gentler climb: a top item is ~13x a cheap
// one, not ~30x) and gives every item its own nudge, -30% to +40%, fixed by its
// id. So rarity is a look, not a price bracket: a pricey Rare can cost more than
// a cheap Epic. Unlocks keep their own price.
const hash01 = s => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) } return (x >>> 0) / 4294967295 }
const cost = i => {
  if (!i.price || i.unlock) return i
  const v = 400 * Math.pow(i.price / 400, 0.75) * (0.7 + hash01(i.id) * 0.7)
  return { ...i, weight: i.price, price: Math.max(150, Math.round(v / 50) * 50) }
}
const onPass = i => (PASS_ITEMS[i.id] ? { ...i, pass: PASS_ITEMS[i.id] } : i)
export const ITEMS = [...AV, ...NC, ...NFX, ...PL, ...WF, ...WS, ...CT, ...RS, ...EN, ...STG].map(cost).map(onPass).concat(UL)
const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]))
export const itemById = id => (id ? BY_ID[id] ?? null : null)
export const itemsFor = slot => ITEMS.filter(i => i.slot === slot)
export const isFree = i => !!i?.free
// still new in the Shop (its NEW tag), by the local date
export const isFresh = i => { if (!i?.fresh) return false; const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return k <= i.fresh }
export const forSale = i => !!i && !i.ach && !i.free && !i.pass && !i.streak && !i.cup && !i.tourney && !i.vault

// One line of copy for the detail sheet
export const BLURB = {
  avatar: 'Your profile picture: on your player card, in chat and on the Blacktop.',
  nameColor: 'The color of your username everywhere it shows.',
  nameFx: 'An effect on your username. Stacks with any color.',
  plate: 'A nameplate behind your username on your card, in chat and in lobbies.',
  winFx: 'Plays when you win: titles, awards and Blacktop games.',
  winSound: 'The sound of your wins, played with your victory effect.',
  court: 'The court your Blacktop games are played on.',
  reel: 'The look of your spin reels when you build a player.',
  entrance: 'Plays on your seat when you join a Trait Auction or Blacktop lobby. Everyone in the lobby sees it.',
  stage: 'The backdrop behind the player on the build screen, in every sport.',
}
