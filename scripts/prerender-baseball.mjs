// Writes dist/baseball.html: the built index.html with /baseball's own title, description, canonical, the game and
// FAQ JSON-LD in <head>, and the landing content inside #root (scripts/seo/landing.mjs: how it works, the batter and
// pitcher ratings, players on the wheel with their best grades, the FAQ). The same job prerender-soccer.mjs does for
// /soccer: crawlers that don't run JavaScript see a baseball page, and React replaces the static #root as it mounts.
//
// Only while baseball is switched on (src/lib/baseballLive.js), or forced to look at it (SEO_FORCE=baseball, see
// scripts/seo/sports.mjs): until then /baseball is football's Home, so there's no baseball page to bake.
//
// Title/description must match BASEBALL_TITLE / BASEBALL_DESC in src/components/BaseballApp.jsx.
import { readFileSync, writeFileSync } from 'fs'
import { sportLive, esc } from './seo/sports.mjs'
import { baseballLanding } from './seo/landing.mjs'

if (!sportLive('baseball')) {
  console.log('prerender-baseball: baseball is off (lib/baseballLive.js), no baseball.html')
  process.exit(0)
}

const SITE  = 'https://build-a-player.com'
const TITLE_TXT = 'Build-A-Player Baseball: Build a Batter or Pitcher — MLB Player Creator & Simulator'
const DESC_TXT  = 'Build a baseball player — spin the wheel to make your own hitter or pitcher from real MLB players and franchise legends, then play a 162-game season, chase the MVP and the Cy Young, and win the World Series. Free baseball player creator.'
const TITLE = esc(TITLE_TXT), DESC = esc(DESC_TXT)

const { body: BODY, head: HEAD } = await baseballLanding({ title: TITLE_TXT, desc: DESC_TXT })

let html = readFileSync('dist/index.html', 'utf8')
const replace = (pattern, value) => {
  if (!pattern.test(html)) throw new Error(`prerender-baseball: nothing matched ${pattern}`)
  html = html.replace(pattern, () => value)
}

// data-rh: Helmet-managed tags, so BaseballApp's <Helmet> replaces these once React mounts
replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
replace(/<meta name="description" content="[^"]*"\s*\/?>/,
  `<meta name="description" content="${DESC}" data-rh="true" />\n    <link rel="canonical" href="${SITE}/baseball" data-rh="true" />`)
replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${TITLE}" data-rh="true" />`)
replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${DESC}" data-rh="true" />`)
replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${SITE}/baseball" data-rh="true" />`)
replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${TITLE}" />`)
replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${DESC}" />`)
replace(/<\/head>/, `  ${HEAD}\n  </head>`)
replace(/<div id="root"><\/div>/, `<div id="root">\n      ${BODY}\n    </div>`)

writeFileSync('dist/baseball.html', html)
console.log('prerender-baseball: wrote dist/baseball.html')
