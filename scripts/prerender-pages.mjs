// Static text for the pages that were only JavaScript, so assistants and crawlers that don't run it (most AI
// crawlers, link previews, Bing's first pass) read the page, not just its title. After the other prerender steps in
// npm run build, it writes:
//   dist/wiki.html, dist/wiki/<page>.html    every wiki page, rendered by the wiki's own components (scripts/seo/ssr-entry.jsx)
//   dist/about.html, privacy.html, terms.html  the same pages the game shows
//   dist/index.html                            Home's text in #root (also what every other SPA address falls back to)
//   dist/llms.txt                              the llms.txt summary for AI assistants
//   dist/sitemap.xml                           those pages, with when each last changed
// Each page is the built index.html with its own title, description and canonical; the text sits in #root inside
// .seo-prerender, which index.html hides once JavaScript runs (.bap-js), and React replaces on mount. The boot guard in
// index.html counts a #root still holding .seo-prerender as "not started", as it does for /bucket and /soccer.
// Cloudflare Pages serves dist/<path>.html at /<path> ahead of the SPA fallback in public/_redirects.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { execSync } from 'child_process'
import { escAttr, ldScript } from './seo/head.mjs'
import { isClean } from './clean-flag.mjs'
import { cleanTerms } from '../src/lib/termMap.js'

// the clean build (every build since 11-30) keeps these pages: their HTML loses the leagues' marks and the teams'
// nicknames in clean-dist.mjs (scripts/clean-html.mjs), and llms.txt goes through the same words here
const clean = isClean()

process.env.NODE_ENV = 'production'
const { createServer } = await import('vite')
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', mode: 'production' })
let wiki, legal, copy
try {
  const m = await vite.ssrLoadModule('/scripts/seo/ssr-entry.jsx')
  wiki = await m.renderWiki()
  legal = m.renderLegal()
  copy = m.copy
} finally { await vite.close() }

const { SITE, SITE_NAME, SITE_TITLE, SITE_DESC, SITE_SUMMARY, SPORTS, MODES, NOT_AFFILIATED } = copy
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const today = new Date().toISOString().slice(0, 10)
const lastChanged = paths => { try { return execSync(`git log -1 --format=%cs -- ${paths.join(' ')}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || today } catch { return today } }

const SHELL = readFileSync('dist/index.html', 'utf8')
if (!SHELL.includes('<div id="root"></div>')) throw new Error('prerender-pages: dist/index.html has no empty #root (run it once, after the other prerender steps)')
const crumbsLd = list => ldScript({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) })
const faqLd = faq => ldScript({ '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })

// the shell with one page's head and text. helmet: the page's React side sets its own description and canonical
// (react-helmet-async), so those carry data-rh and get replaced rather than doubled; the wiki sets its canonical too
function page({ path, title, desc, body, head = '', helmet = false, helmetCanonical = false }) {
  let html = SHELL
  const rh = helmet ? ' data-rh="true"' : ''
  const sub = (re, v) => { if (!re.test(html)) throw new Error(`prerender-pages: nothing matched ${re}`); html = html.replace(re, () => v) }
  sub(/<html lang="en">/, `<html lang="en" data-site-title="${escAttr(SITE_TITLE)}">`)
  sub(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  sub(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escAttr(desc)}"${rh} />\n    <link rel="canonical" href="${SITE}${path}"${helmetCanonical ? rh : ''} />`)
  sub(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${escAttr(title)}" />`)
  sub(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${escAttr(desc)}" />`)
  sub(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${SITE}${path}" />`)
  sub(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${escAttr(title)}" />`)
  sub(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
  // (Home's game JSON-LD stays on Home: another page's own replaces it)
  if (path !== '/') sub(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, head || '')
  else if (head) sub(/<\/head>/, `  ${head}\n  </head>`)
  sub(/<div id="root"><\/div>/, `<div id="root">\n      <main class="seo-prerender seo-landing">\n${body}\n      </main>\n    </div>`)
  return html
}
const write = (file, html) => { mkdirSync(file.replace(/\/[^/]+$/, ''), { recursive: true }); writeFileSync(file, html) }
const sitemap = []   // [path, lastmod, changefreq, priority]

// ── the wiki ──
const wikiSrc = lastChanged(['src/components/wiki', 'src/components/RatingsTable.jsx', 'src/data', 'src/lib/siteCopy.js'])
for (const w of wiki) {
  const crumbs = [['Build-A-Player', '/'], ['Wiki', '/wiki'], ...(w.slug === 'main' ? [] : [[w.title.replace(/ - Build-A-Player Wiki$/, ''), w.path]])]
  const head = [crumbsLd(crumbs), ...(w.faq ? [faqLd(w.faq)] : [])].join('\n    ')
  const file = w.slug === 'main' ? 'dist/wiki.html' : `dist/wiki/${w.slug}.html`
  write(file, page({ path: w.path, title: w.title, desc: w.description, body: w.html, head, helmet: true, helmetCanonical: true }))
  sitemap.push([w.path, wikiSrc, w.slug === 'main' || w.slug === 'ratings' ? 'weekly' : 'monthly', w.slug === 'main' ? '0.8' : w.slug === 'faq' ? '0.7' : '0.6'])
}

// ── About, Privacy, Terms ──
const LEGAL = [
  ['about', 'About Build-A-Player', SITE_DESC, 'src/components/AboutPage.jsx', '0.5'],
  ['privacy', 'Privacy Policy - Build-A-Player', 'How Build-A-Player collects, uses and protects your information, and how to delete your account.', 'src/components/PrivacyPage.jsx', '0.3'],
  ['terms', 'Terms of Service - Build-A-Player', 'The terms for playing Build-A-Player: accounts, purchases, online play and conduct.', 'src/components/TermsPage.jsx', '0.3'],
]
for (const [slug, title, desc, src, prio] of LEGAL) {
  const head = crumbsLd([['Build-A-Player', '/'], [title.replace(/ - Build-A-Player$/, ''), `/${slug}`]])
  write(`dist/${slug}.html`, page({ path: `/${slug}`, title, desc, body: legal[slug], head, helmet: true }))
  sitemap.push([`/${slug}`, lastChanged([src, 'src/components/LegalShell.jsx', 'src/lib/siteCopy.js']), 'yearly', prio])
}

// ── Home ──
const hasRatings = s => existsSync(`dist/${s}/ratings.html`)
const wikiLinks = wiki.filter(w => w.slug !== 'main').map(w => `<li><a href="${w.path}">${esc(w.title.replace(/ - Build-A-Player Wiki$/, ''))}</a>: ${esc(w.description)}</li>`).join('\n          ')
const faq = wiki.find(w => w.faq)?.faq ?? []
const homeBody = `        <h1>Build-A-Player: Build a Player from Real Football, Basketball &amp; Soccer Stars</h1>
        <p>${esc(SITE_SUMMARY)}</p>
        <h2>How it works</h2>
        <ol>
          <li>Pick a sport and a position, and Current (today&rsquo;s rosters) or All-Time (each franchise&rsquo;s greats).</li>
          <li>The first wheel lands on a team, the second on one of its players. Keep one of his ratings; everything else about him is gone.</li>
          <li>Fill every slot. Each rating runs from 0 to 11, shown as a letter grade from F to S, and the build gets an overall rating.</li>
          <li>Play it: a full season, a Career, a Franchise, or a live game against other players.</li>
        </ol>
        <h2>Sports</h2>
        <ul>
          ${SPORTS.map(([n, path, d]) => `<li><a href="${path}">${esc(n)}</a>: ${esc(d)}</li>`).join('\n          ')}
        </ul>
        <h2>Ways to play</h2>
        <ul>
          ${MODES.map(([n, d]) => `<li><b>${esc(n)}.</b> ${esc(d)}</li>`).join('\n          ')}
        </ul>
        <h2>Questions</h2>
        ${faq.slice(1, 6).map(([q, a]) => `<h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n        ')}
        <p><a href="/wiki/faq">More questions</a></p>
        <h2>The wiki</h2>
        <ul>
          ${wikiLinks}
        </ul>
        ${hasRatings('soccer') ? '<p><a href="/soccer/ratings">Soccer player ratings</a></p>' : ''}
        <p><a href="/about">About</a> &middot; <a href="/privacy">Privacy</a> &middot; <a href="/terms">Terms</a> &middot; <a href="/support">Support</a></p>
        <p>${esc(NOT_AFFILIATED)}</p>`
// (index.html keeps its own title and tags: it's also the fallback for every address without a file)
writeFileSync('dist/index.html', SHELL.replace('<div id="root"></div>', `<div id="root">\n      <main class="seo-prerender seo-landing">\n${homeBody}\n      </main>\n    </div>`))
sitemap.unshift(['/', lastChanged(['index.html', 'src/lib/siteCopy.js', 'scripts/prerender-pages.mjs']), 'weekly', '1.0'])

// ── llms.txt (https://llmstxt.org) ──
const md = s => String(s).replace(/\s+/g, ' ').trim()
const ratingsHubs = ['soccer', 'baseball'].filter(hasRatings)
const llms = `# ${SITE_NAME}

> ${md(SITE_DESC)}

${md(SITE_SUMMARY)}

${md(NOT_AFFILIATED)}

Ratings run from 0 to 11 on every trait, shown as letter grades from F to S; they are set by hand per position and updated through the season. The game is free in any web browser at ${SITE}/.

## Sports

${SPORTS.map(([n, path, d]) => `- [${n}](${SITE}${path}): ${md(d)}`).join('\n')}

## Modes

${MODES.map(([n, d]) => `- ${n}: ${md(d)}`).join('\n')}

## Wiki

${wiki.map(w => `- [${w.slug === 'main' ? 'Build-A-Player Wiki' : w.title.replace(/ - Build-A-Player Wiki$/, '')}](${SITE}${w.path}): ${md(w.description)}`).join('\n')}

## Player ratings

- [All player ratings (wiki)](${SITE}/wiki/ratings): every current and all-time player in every pool, football and basketball${ratingsHubs.length ? ' and soccer' : ''}
${ratingsHubs.map(s => `- [${s.charAt(0).toUpperCase() + s.slice(1)} ratings](${SITE}/${s}/ratings): every team and player, one page each`).join('\n')}

## About

- [About](${SITE}/about)
- [Privacy Policy](${SITE}/privacy)
- [Terms of Service](${SITE}/terms)
- [Support](${SITE}/support)
- Contact: buildaplayer@outlook.com

## Optional

- [X (@Build_A_Player)](https://x.com/Build_A_Player)
- [Discord](https://discord.gg/zdZBu2VjUD)
`
writeFileSync('dist/llms.txt', clean ? llms.split('\n').map(l => cleanTerms(l)).join('\n') : llms)

// ── sitemap.xml: these pages, upserted (seo-ratings.mjs added the ratings pages already) ──
let sm = readFileSync('dist/sitemap.xml', 'utf8')
for (const [path, mod, freq, prio] of sitemap) {
  const loc = `${SITE}${path}`
  const entry = `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${mod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${prio}</priority>\n  </url>\n`
  const re = new RegExp(`  <url>\\s*<loc>${loc.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}</loc>[\\s\\S]*?</url>\\n`)
  sm = re.test(sm) ? sm.replace(re, () => entry) : sm.replace('</urlset>', `${entry}</urlset>`)
}
writeFileSync('dist/sitemap.xml', sm)

console.log(`prerender-pages: wrote ${wiki.length} wiki pages, about, privacy, terms, Home's text, llms.txt; sitemap now ${(sm.match(/<loc>/g) || []).length} URLs`)
