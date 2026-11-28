// Writes dist/soccer.html: the built index.html with /soccer's own title, description, canonical, the game and FAQ
// JSON-LD in <head>, and the landing content inside #root (scripts/seo/landing.mjs: how it works, the nine ratings,
// players on the wheel with their best grades, the FAQ). The same job prerender-bucket.mjs does for /bucket: crawlers
// that don't run JavaScript see a soccer page, and React replaces the static #root as soon as it mounts.
//
// Only while soccer is switched on (src/lib/soccerLive.js), or forced to look at it (SEO_FORCE=soccer, see
// scripts/seo/sports.mjs): until then /soccer is football's Home, so there's no soccer page to bake.
//
// Title/description must match SOCCER_TITLE / SOCCER_DESC in src/components/SoccerApp.jsx.
import { readFileSync, writeFileSync } from 'fs'
import { sportLive, esc } from './seo/sports.mjs'
import { soccerLanding } from './seo/landing.mjs'

if (!sportLive('soccer')) {
  console.log('prerender-soccer: soccer is off (lib/soccerLive.js), no soccer.html')
  process.exit(0)
}

const SITE  = 'https://build-a-player.com'
const TITLE_TXT = 'Build-A-Player Soccer: Build a Striker — Soccer Player Creator & Simulator'
const DESC_TXT  = "Build a soccer player — spin the wheel to make your own striker from real players at Europe's top clubs or World Cup legends, then play a full season, chase the Golden Boot and the Ballon d'Or. Free soccer player creator."
const TITLE = esc(TITLE_TXT), DESC = esc(DESC_TXT)

const { body: BODY, head: HEAD } = await soccerLanding({ title: TITLE_TXT, desc: DESC_TXT })

let html = readFileSync('dist/index.html', 'utf8')
const replace = (pattern, value) => {
  if (!pattern.test(html)) throw new Error(`prerender-soccer: nothing matched ${pattern}`)
  html = html.replace(pattern, () => value)
}

// data-rh: Helmet-managed tags, so SoccerApp's <Helmet> replaces these once React mounts
replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
replace(/<meta name="description" content="[^"]*"\s*\/?>/,
  `<meta name="description" content="${DESC}" data-rh="true" />\n    <link rel="canonical" href="${SITE}/soccer" data-rh="true" />`)
replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${TITLE}" data-rh="true" />`)
replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${DESC}" data-rh="true" />`)
replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${SITE}/soccer" data-rh="true" />`)
replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${TITLE}" />`)
replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${DESC}" />`)
replace(/<\/head>/, `  ${HEAD}\n  </head>`)
replace(/<div id="root"><\/div>/, `<div id="root">\n      ${BODY}\n    </div>`)

writeFileSync('dist/soccer.html', html)
console.log('prerender-soccer: wrote dist/soccer.html')
