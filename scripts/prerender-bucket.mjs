// Writes dist/bucket.html — the built index.html with /bucket's own title,
// description, canonical and a short static heading + intro inside #root.
//
// The site is a client-side SPA, so every route used to get the same
// index.html ("Build-A-Player | Build-A-Bucket", no canonical, empty body).
// Cloudflare Pages serves a real bucket.html at /bucket ahead of its SPA
// fallback, so crawlers that don't run JavaScript (Bing, link previews) and
// Google's first pass now see a basketball page. React replaces the static
// #root contents as soon as it mounts.
//
// Title must match `bucketHead` in src/components/BucketApp.jsx; the description is BUCKET_DESC in src/lib/siteCopy.js.
import { readFileSync, writeFileSync } from 'fs'
import { BUCKET_DESC, MODES, NOT_AFFILIATED } from '../src/lib/siteCopy.js'

const SITE  = 'https://build-a-player.com'
const TITLE = 'Build-A-Bucket: Build a Basketball Player (NBA) — Player Creator & Simulator'
const DESC  = BUCKET_DESC   // (lib/siteCopy.js: the site's one description, basketball's line)

// the two positions' ten ratings, read from the data files the wheel spins (plain arrays at the top of each file)
const { BUCKET_ATTR } = await import('../src/data/nba-attrs.js')
const typesOf = (file, name) => JSON.parse(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`).exec(readFileSync(file, 'utf8'))[1])
const labels = ts => ts.map(t => BUCKET_ATTR[t]?.label ?? t).join(', ')
const GUARD = labels(typesOf('src/data/nba-guards.js', 'GUARD_TYPES')), BIG = labels(typesOf('src/data/nba-bigs.js', 'BIG_TYPES'))
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const BODY = `<main class="seo-prerender seo-landing">
        <h1>Build-A-Bucket: Build a Basketball Player</h1>
        <p>Spin the wheel of real NBA players and take one part of each player&rsquo;s game &mdash; jump shot, handles, finishing, defense, size &mdash; until you&rsquo;ve built your own basketball player. Then simulate a full NBA season, go head-to-head, and climb the all-time GOAT leaderboard.</p>
        <p>${esc(BUCKET_DESC)}</p>
        <h2>How it works</h2>
        <ol>
          <li>Pick a guard or a big, and Current (today&rsquo;s NBA rosters) or All-Time (each franchise&rsquo;s legends).</li>
          <li>The first wheel lands on a team, the second on one of its players. Keep one of his ratings.</li>
          <li>Fill all ten slots and the build has an overall rating.</li>
          <li>Play the season: 82 games, the play-in and four best-of-seven rounds, with the box scores and the awards.</li>
        </ol>
        <h2>Positions and ratings</h2>
        <p>Every rating runs from 0 to 11, shown as a letter grade from F to S.</p>
        <ul>
          <li>Guard: ${esc(GUARD)}.</li>
          <li>Big: ${esc(BIG)}.</li>
        </ul>
        <h2>Ways to play</h2>
        <ul>
          ${MODES.map(([n, d]) => `<li><b>${esc(n)}.</b> ${esc(d)}</li>`).join('\n          ')}
        </ul>
        <h2>Learn more</h2>
        <p><a href="/wiki/seasons">How an NBA season is simulated</a> &middot; <a href="/wiki/ratings">Every player&rsquo;s ratings</a> &middot; <a href="/wiki/faq">Questions</a> &middot; <a href="/wiki/career">Career</a> &middot; <a href="/">Build-A-Player (football)</a></p>
        <p>${esc(NOT_AFFILIATED)}</p>
      </main>`

let html = readFileSync('dist/index.html', 'utf8')
const replace = (pattern, value) => {
  if (!pattern.test(html)) throw new Error(`prerender-bucket: nothing matched ${pattern}`)
  html = html.replace(pattern, value)
}

// data-rh marks a tag as Helmet-managed, so once React mounts, BucketApp's
// <Helmet> replaces these instead of adding a second copy of each. Only on
// tags Helmet itself renders — it would drop any other data-rh tag.
replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
replace(/<meta name="description" content="[^"]*"\s*\/?>/,
  `<meta name="description" content="${DESC}" data-rh="true" />\n    <link rel="canonical" href="${SITE}/bucket" data-rh="true" />`)
replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${TITLE}" data-rh="true" />`)
replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${DESC}" data-rh="true" />`)
replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${SITE}/bucket" data-rh="true" />`)
replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${TITLE}" />`)
replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${DESC}" />`)
replace(/<div id="root"><\/div>/, `<div id="root">\n      ${BODY}\n    </div>`)

writeFileSync('dist/bucket.html', html)
console.log('prerender-bucket: wrote dist/bucket.html')
