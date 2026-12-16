// The clean build's leak check (scripts/clean-flag.mjs: app-clean, the App Store IP-safe build). Run it on a clean
// dist before every app-clean build; scripts/clean-dist.mjs runs it as its last step and fails the build on a leak.
//
//   npm run build   (or npm run build:app)
//   node scripts/clean-audit.mjs [dist]
//
// It fails on:
//  1. files: headshots, team/league/conference logos (logos/ outside logos/nations), Home's figures that wear team
//     marks, the Salary Cap screenshots, the leagues' trophy renders, screenshots with real photos or marks
//     (patch notes, PrizePicks' phone)
//  2. pictures nobody has looked at: every image and video in dist must be on the REVIEWED list below, checked by eye
//     for logos, photos and marks. A new picture in public/ fails here until it's looked at and added (or stripped
//     from the clean build in clean-dist.mjs). Inside clean-dist (the build itself) this one only warns.
//  3. words: a league mark in the built script's strings that the clean build's filter (src/lib/termMap.js, which
//     lib/appTerms.js runs on every piece of text the page shows) would leave standing; any league mark or team name
//     in the built HTML, manifest, sitemap or robots; a photo host (ESPN, FotMob, the leagues' own sites) in a URL.
// Kept on purpose: the disclaimers ("not affiliated with ... the NFL, the NBA ..."), which termMap.js's DISCLAIMER
// keeps whole, and the college conferences' abbreviations (SEC, ACC: the owner, 11-25). AFC and NFC go (American and
// National, owner 11-30), and so do the soccer clubs' names (termMap.js CLUB: a club by its town). The Golden Boot,
// the European Cup and the Cup Winners' Cup are generic or historic names and stay. Data keys the page never shows
// (espn ids, 'nfl' / 'nba' sport keys) are lower case or not words of their own and aren't checked.
import { readdirSync, readFileSync, statSync, existsSync } from 'fs'
import { join, relative } from 'path'
import { fileURLToPath } from 'url'
import { cleanTerms, DISCLAIMER, CLUB_MARK } from '../src/lib/termMap.js'

// ── 1. files that must never be in the clean dist ──────────────────────────────────────────────────────────
const BANNED = [
  [/^headshots\//, 'a player headshot'],
  [/^logos\/(?!nations\/)(?!Capimages-removebg-preview\.png$)/, 'a team, league or conference logo'],
  [/^modes\/fig-(qb|qb2|wr|te|db)\.webp$/, "a Home figure wearing a team's marks (the clean build uses modes/clean/)"],
  [/^modes\/(nfl|bucket|soccer|baseball)-salary\.webp$/, 'a Salary Cap screenshot full of real photos'],
  [/^trophy(basketball)?\.webp$/, "a render of a league's trophy"],
  [/^patch\/(world-cup-build|bomb-it)\.webp$/, "a patch notes screenshot with real photos or a team's name"],
]
// ── 2. every picture in the clean dist, looked at by eye (2026-11-29): no logo, photo or league mark on any ─────
const REVIEWED_DIRS = [/^courts\//, /^logos\/nations\//, /^shop\/coins-\d\.webp$/, /^fx\//, /^wordmark\//, /^favicon_io \(1\)\//,
  /^brand\/wordmark\//,   // (12-16: the website's new BUILD A PLAYER lettering, cut from the owner's art: letters only)
  /^brand\/goat\//]       // (12-16: Home's goat lockup, the pieces of the owner's own icon art: his goat, ball, three badges, the lettering)
const REVIEWED = new Set([
  'patch/2m-drill.webp', 'patch/badges-jerseys.webp',   // (12-02 patch notes: our own badges and jerseys, no marks or photos)
  // the game's own marks and icons
  '32-0logocutout.png', 'Build-A-Player-3 1.png', 'Transparent_Image-01.png', 'Transparent_Image-02.png', 'android-chrome-192x192.png',
  'android-chrome-512x512.png', 'apple-touch-icon.png', 'bap-mark.webp', 'boot-logo.webp', 'favicon-16x16.png', 'favicon-32x32.png', 'favicon.ico',
  'logo-v2.png', 'logo-v3.png', 'playmaker-games.png', 'playmkr.png', 'sportsdeck-logo.png', 'bbicon.png', 'badges/app-store.svg',
  'logos/Capimages-removebg-preview.png',
  'brand/sil-nfl.webp', 'brand/sil-bucket.webp', 'brand/sil-soccer.webp', 'brand/sil-baseball.webp',   // (12-14: the app icon's own player silhouettes, cut from assets/icon-source.png)
  // backgrounds (stadiums and arenas with nothing legible), silhouettes and plain figures
  'baseballbackground.webp', 'bucketbackground.webp', 'court-blacktop1.webp', 'footballbackground.webp', 'footballbackground-blur.webp',
  'footballbackground-soft.webp', 'soccerbackground.webp', 'soccerbackground-nolights.webp', 'basketballsilhouette.png', 'basketballsilhouetteheadless.png',
  'db-silhouette.png', 'db-svg.svg', 'dl-silhouette.svg', 'dl-silhouette.webp', 'dl-svg.svg', 'k-silhouette.webp', 'lb-silhouette.webp', 'ol-silhouette.webp',
  'qb-silhouette-ghost.png', 'qb-silhouette.webp', 'rb-silhouette.webp', 'st-silhouette.webp', 'wr-silhouette.png', 'wr-silhouette.svg', 'wr-svg.svg',
  'genericdark.png', 'genericdark.webp', 'genericlight.png', 'genericlight.webp', 'mvp.png',
  // drawn art: the clean Home figures (marks painted out), the plain-uniform runner, the app's own Salary Cap boards
  'modes/clean/fig-qb.webp', 'modes/clean/fig-qb2.webp', 'modes/clean/fig-wr.webp', 'modes/fig-rb.webp',
  'modes/app-bucket-salary.webp', 'modes/app-nfl-salary.webp', 'modes/app-soccer-salary.webp', 'modes/app-baseball-salary.webp',
  // Franchise's own balls and trophy (no league's)
  'franchise/art/basketball-card.webp', 'franchise/art/football-card.webp', 'franchise/art/trophy-wide.webp', 'franchise/trophy/poster.webp',
  'franchise/art/basketball-card-turn.mp4', 'franchise/art/basketball-card-turn.webm', 'franchise/art/football-card-turn.mp4',
  'franchise/art/football-card-turn.webm', 'franchise/art/trophy-hero-turn.mp4', 'franchise/art/trophy-hero-turn.webm',
  'franchise/trophy/trophy.mp4', 'franchise/trophy/trophy.webm',
  // the 3D jersey's light (scripts/jerseys-3d, 11-30): white cloth lit in Blender, no number, no mark. Inlined into
  // lib/jersey3dData.js (so never a file in dist); listed here as looked at, should they ever ship as files
  ...['tee', 'tankv', 'tankr', 'soc'].flatMap(c => [`assets/jersey3d/${c}-shade.webp`, `assets/jersey3d/${c}-light.webp`]),
  // patch notes screenshots of the game's own drawn art
  'patch/durability.webp', 'patch/get-a-bucket.webp',
])
const PICTURE = /\.(png|webp|jpe?g|gif|svg|avif|ico|mp4|webm|mov)$/i

// ── 3. words ───────────────────────────────────────────────────────────────────────────────────────────────
// (SEC and ACC stay: the conferences go by their abbreviations in the clean build)
// (the leagues' own names, NFL, NBA, NCAA, AFC/NFC…, may stay on the website for information, owner 12-01: termMap.js LEAGUE_NAME)
export const MARK = /\b(FIFA|UEFA|NFLPA|NBPA|MLBPA|FIFPRO|Premier League|Champions League|Europa League|World Cups?|Super Bowls?|Pro Bowl\w*|Heisman|March Madness|Final Four|Lombardi|Larry O'Brien|ESPN|Ballon d['’]Or|Bundesliga|La Liga|Serie A|Ligue 1|College Football Playoff|CFP|Sweet (?:16|Sixteen)|Elite Eight|Naismith|Rose Bowl|Big Ten|Pac-12|Big 12|Big East|Kopa Trophy|World Series|(?:Orange|Sugar|Fiesta|Cotton|Peach|Citrus|ReliaQuest|Pop-Tarts|Xbox|Alamo|Gator|Holiday|Music City|Liberty|Senior) Bowl|SoFi|Gainbridge|State Farm Stadium|Mercedes-Benz Stadium|Caesars Superdome|(?:Outland|Nagurski|Bednarik|Thorpe|Biletnikoff|Doak Walker|Davey O'Brien|Mackey|Butkus|Hendricks|Maxwell|Walter Camp|Lott IMPACT|Cousy|Jerry West|Julius Erving|Karl Malone|Abdul-Jabbar|Wayman Tisdale) (?:Award|Trophy)|Selection Sunday|First Four|NIT|National Invitation Tournament|Battle 4 Atlantis|Jimmy V Classic|CBS Sports|Madden|Pac-(?:8|10)|FA Cup|Copa del Rey|Coppa Italia|DFB-Pokal|Coupe de France|Copa Am[eé]rica|AFCON|Africa Cup of Nations|Asian Cup|Gold Cup|Golden Ball|Golden Shoe|Pichichi|Zarra Trophy|Serie B|Ligue 2|Eredivisie|Legion of Boom|Lambeau Leap)\b/
const PHOTO_HOST = /https?:\/\/[a-z0-9.-]*\b(espncdn\.com|espn\.com|fotmob\.com|nfl\.com|nba\.com|ncaa\.com|mlb\.com|mlbstatic\.com|cbssports\.com|sports-reference\.com|wikimedia\.org|wikipedia\.org)/i
const LITERAL = /"((?:[^"\\\n]|\\.){2,20000})"|'((?:[^'\\\n]|\\.){2,20000})'|`((?:[^`\\]|\\.){2,20000})`/g
// (the Inter typeface is no club: a font's name in a stylesheet or a fonts address)
const FONT = /family=[^"'&>]*|font-family:[^;}"]*/g
// players whose names hold a team's nickname (no team: the man)
const PEOPLE = /\bMagic Johnson\b/g
const near = (s, i, n = 0) => s.slice(Math.max(0, i - 60), i + n + 60).replace(/\s+/g, ' ')

// the pro teams' full names and nicknames (src/data/jersey-index.json), for the HTML: the page's own words never go
// through lib/appTerms.js
function teamWords() {
  const p = new URL('../src/data/jersey-index.json', import.meta.url)
  if (!existsSync(p)) return null
  const idx = JSON.parse(readFileSync(p, 'utf8')), words = new Set()
  for (const lg of ['nfl', 'nba']) for (const t of Object.values(idx.teams?.[lg] ?? {})) if (t[2] && t[3]) { words.add(`${t[2]} ${t[3]}`); words.add(t[3]) }
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b(${[...words].sort((a, b) => b.length - a.length).map(esc).join('|')})\\b`)
}

export function auditDist(dist = 'dist', { strict = false, quiet = false } = {}) {
  const fails = [], warns = []
  if (!existsSync(dist)) { console.error(`clean-audit: no ${dist}`); return { ok: false, fails: ['no dist'], warns } }
  const files = []
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(relative(dist, p).split('\\').join('/')) } }
  walk(dist)
  const TEAM = teamWords()

  for (const f of files) {
    const ban = BANNED.find(([re]) => re.test(f))
    if (ban) { fails.push(`file  ${f}: ${ban[1]}`); continue }
    if (PICTURE.test(f)) {
      if (!REVIEWED.has(f) && !REVIEWED_DIRS.some(re => re.test(f))) (strict ? fails : warns).push(`file  ${f}: a picture nobody has checked for logos, photos or marks (look at it, then add it to REVIEWED in scripts/clean-audit.mjs, or leave it out of the clean build in clean-dist.mjs)`)
    }
  }

  for (const f of files) {
    const p = join(dist, f)
    if (/\.(js|mjs)$/.test(f)) {
      const src = readFileSync(p, 'utf8')
      const host = src.match(PHOTO_HOST)
      if (host) fails.push(`url   ${f}: a photo host in an address: ${near(src, host.index, host[0].length)}`)
      const seen = new Set()
      for (const m of src.matchAll(LITERAL)) {
        const s = m[1] ?? m[2] ?? m[3]
        if (!(MARK.test(s) || CLUB_MARK.test(s)) || DISCLAIMER.test(s)) continue
        // (not a string: the code between two quotes, termMap.js's own rules among it)
        if (/\[\/\\b|\/g,/.test(s)) continue
        const left = cleanTerms(s)
        const hit = left.match(MARK) ?? left.match(CLUB_MARK)
        if (!hit) continue
        const k = hit[0] + '|' + near(left, hit.index, hit[0].length)
        if (seen.has(k)) continue
        seen.add(k)
        fails.push(`text  ${f}: "${hit[0]}" would still show: …${near(left, hit.index, hit[0].length)}…  (add a rule to src/lib/termMap.js)`)
      }
    } else if (/\.(html?|json|webmanifest|xml|txt|css)$/.test(f) && !/^(\.well-known|ads\.txt)/.test(f) && f !== 'loading.json') {
      let src = readFileSync(p, 'utf8')
      if (/\.html?$/.test(f)) src = src.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, m => (/application\/ld\+json/.test(m) ? m : ' ')).replace(/<!--[\s\S]*?-->/g, ' ')
      // each sentence on its own, so a disclaimer is judged by itself
      for (const part of src.split(/(?<=[.!?])\s+|[<>]|"\s*,\s*"/)) {
        if (DISCLAIMER.test(part)) continue
        const hit = part.match(MARK) || (!/\.css$/.test(f) && part.replace(FONT, ' ').match(CLUB_MARK)) || (TEAM && /\.html?$/.test(f) && part.replace(PEOPLE, ' ').match(TEAM))
        if (hit) fails.push(`text  ${f}: "${hit[0]}": …${near(part, hit.index, hit[0].length)}…`)
        const host = part.match(PHOTO_HOST)
        if (host) fails.push(`url   ${f}: ${host[0]}`)
      }
    }
  }
  const ok = !fails.length
  if (!quiet) {
    for (const x of fails) console.log('LEAK  ' + x)
    for (const x of warns) console.log('warn  ' + x)
    console.log(`clean-audit: ${files.length} files in ${dist}, ${fails.length} leak${fails.length === 1 ? '' : 's'}${warns.length ? `, ${warns.length} unreviewed picture${warns.length === 1 ? '' : 's'}` : ''}: ${ok ? 'clean' : 'NOT CLEAN'}`)
  }
  return { ok, fails, warns }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { ok } = auditDist(process.argv[2] ?? 'dist', { strict: true })
  process.exit(ok ? 0 : 1)
}
