// Player ratings pages for search (after the prerender steps in npm run build):
//   /<sport>/ratings                 the hub: every team, and the top grades in each trait
//   /<sport>/ratings/<team>          a club's (or a World Cup nation's legends') grades in one table
//   /<sport>/ratings/<player>        one page per real man in the pool: his grades, a plain write-up, a link into the mode
// for soccer and baseball, each only while that sport is live (src/lib/soccerLive.js, baseballLive.js). Static HTML, no React: written as dist/<sport>/ratings.html and dist/<sport>/ratings/<slug>.html, which
// Cloudflare Pages serves at the extensionless paths ahead of the SPA fallback in public/_redirects (no index.html in
// a folder, so /soccer keeps serving soccer.html). The pages' URLs go into dist/sitemap.xml.
//
// To look at them before a sport goes live: SEO_FORCE=soccer,baseball npm run build (or SEO_FORCE=all).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'fs'
import { isClean } from './clean-flag.mjs'
import { AI_REF_JS } from './seo/head.mjs'
import { SITE, GRADES, letter, esc, sportLive, loadSoccer, loadBaseball, summary, avgOf, topOf } from './seo/sports.mjs'

// (the clean build, every build since 11-30: the pages keep the grades but draw no photos; clean-dist.mjs cleans the words)
const clean = isClean()
// (owner 12-15: no public ratings pages: they gave every grade away, which helps cheating. Off for every sport; the
// old addresses are sent to the sport's page in public/_redirects. The code stays in case it's ever wanted again.)
const RATINGS_PAGES = false
const sports = []
if (RATINGS_PAGES && sportLive('soccer')) sports.push(await loadSoccer())
if (RATINGS_PAGES && sportLive('baseball')) sports.push(await loadBaseball())
for (const s of ['soccer', 'baseball']) if (!sports.some(x => x.id === s)) {
  console.log(`seo-ratings: no ${s} ratings pages`)
  rmSync(`dist/${s}/ratings`, { recursive: true, force: true }); rmSync(`dist/${s}/ratings.html`, { force: true })
}
if (!sports.length) process.exit(0)
if (clean) for (const s of sports) for (const p of s.people) p.photo = null   // initials, no player photos

mkdirSync('dist/seo', { recursive: true })
copyFileSync('scripts/seo/ratings.css', 'dist/seo/ratings.css')
const CSS_V = (() => { let h = 0; for (const c of readFileSync('scripts/seo/ratings.css', 'utf8')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36) })()

const gClass = g => (g >= 11 ? 's' : g >= 8 ? 'a' : g >= 5 ? 'b' : g >= 2 ? 'c' : 'd')
const initials = n => n.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,;:]+\S*$/, '')}…`)
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`
const crumbsLd = list => ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) })

function page({ sport, path, title, desc, body, crumbs, extraLd = '', image = null }) {
  const url = SITE + path
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Build-A-Player" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${image ? esc(image) : `${SITE}/logo-v2.png`}" />
<meta name="twitter:card" content="summary" />
<meta name="theme-color" content="#07090a" />
<link rel="icon" type="image/x-icon" href="/favicon.ico" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="preload" href="/fonts/anton.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/seo/ratings.css?v=${CSS_V}" />
${crumbsLd(crumbs)}
${extraLd}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ZVFT1H73NW"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-ZVFT1H73NW');</script>
<script>${AI_REF_JS}</script>
</head>
<body>
<header class="top"><div class="wrap">
  <a class="wm" href="/" aria-label="Build-A-Player home"><img src="/wordmark/${sport.id === 'soccer' ? 'soccer' : 'nfl'}.webp" alt="Build-A-Player" width="203" height="15" /></a>
  <nav><a href="${sport.path}">PLAY ${sport.label.toUpperCase()}</a><a href="${sport.path}/ratings"${path === `${sport.path}/ratings` ? ' aria-current="page"' : ''}>RATINGS</a></nav>
</div></header>
<main class="wrap">
<ol class="crumbs">${crumbs.map(([n, u], i) => `<li>${i === crumbs.length - 1 ? esc(n) : `<a href="${u}">${esc(n)}</a>`}</li>`).join('')}</ol>
${body}
</main>
<footer class="wrap foot">
  <nav><a href="/">Build-A-Player</a><a href="${sport.path}">${esc(sport.product)}</a><a href="${sport.path}/ratings">${sport.label} ratings</a><a href="/wiki">Wiki</a></nav>
  Grades are Build-A-Player's own, on its F-to-S scale. Player names are used to describe their real-world performance; Build-A-Player is not affiliated with any league, club or player.
</footer>
</body>
</html>
`
}

const crumbBase = sport => [['Build-A-Player', '/'], [sport.label, sport.path], ['Ratings', `${sport.path}/ratings`]]
const teamPath = (sport, t) => `${sport.path}/ratings/${t.slug}`
const playerPath = (sport, p) => `${sport.path}/ratings/${p.slug}`

function card(sport, x, headline) {
  const cats = sport.catsOf(x)
  const note = sport.legendLine(x)
  return `<section class="card">
  <div class="card-head"><h2>${esc(headline)}</h2><span>${esc(x.position.toUpperCase())}${x.row.number != null ? ` · #${x.row.number}` : ''}</span></div>
  ${note ? `<p class="note">${esc(note)}</p>` : ''}
  ${cats.map(c => `<div class="cat"><h3>${esc(c.label)}</h3>
    ${c.types.filter(t => x.row.attrs[t] != null).map(t => { const g = x.row.attrs[t], k = gClass(g); return `<div class="trait"><span class="lab">${esc(sport.attr[t].label)}</span><span class="bar"><i class="b-${k}" style="width:${Math.round((g + 1) / 12 * 100)}%"></i></span><span class="g g-${k}">${letter(g)}</span></div>` }).join('\n    ')}
  </div>`).join('\n  ')}
</section>`
}

function playerPage(sport, p, rankOf) {
  const x = p.primary
  const team = x.teamName
  const best = topOf(x).slice(0, 3).map(e => `${sport.attr[e.t].label} ${letter(e.g)}`).join(', ')
  const buildWhat = sport.id === 'soccer' ? 'striker' : x.side === 'pit' ? 'pitcher' : 'hitter'
  const title = `${p.name} Ratings: ${team} ${x.posShort} | Build-A-Player ${sport.label}`
  const desc = clip(`${p.name}'s Build-A-Player ${sport.label.toLowerCase()} ratings (${team}, ${x.position}): ${best}. Spin his traits into your own ${buildWhat}.`, 160)
  const bio = sport.bio(x, p)
  const twoSides = sport.id === 'baseball' && new Set(p.rows.map(r => r.side)).size > 1
  const head = r => `${r.teamName} · ${r.kind === 'legend' ? (sport.id === 'soccer' ? 'World Cup legend' : 'Franchise legend') : sport.id === 'soccer' ? r.context : '2026'}${twoSides ? ` · ${r.side === 'pit' ? 'Pitching' : 'Hitting'}` : ''}`
  const mates = sport.teams.find(t => t.slug === x.teamSlug).rows.filter(r => r.person !== p && r.kind === x.kind)
    .sort((a, b) => avgOf(b) - avgOf(a)).slice(0, 10)
  const body = `
<div class="player">
  <div class="face"><span class="ini" aria-hidden="true">${esc(initials(p.name))}</span>${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" width="112" height="112" loading="eager" onerror="this.remove()" />` : ''}</div>
  <div>
    <p class="kicker">${sport.label.toUpperCase()} PLAYER RATINGS</p>
    <h1>${esc(p.name)}</h1>
    <div class="meta"><a href="${teamPath(sport, sport.teams.find(t => t.slug === x.teamSlug))}"><b>${esc(team)}</b></a> · ${esc(x.position)}${x.row.number != null ? ` · #${x.row.number}` : ''}</div>
    ${bio.length ? `<ul class="bio">${bio.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
  </div>
</div>
<p class="summary">${esc(summary(sport, x, rankOf(x)))}</p>
<a class="cta" href="${sport.path}">BUILD A PLAYER WITH HIS TRAITS</a>
<p class="cta-note">Spin the wheel in ${esc(sport.product)}: when it lands on ${esc(x.row.short || p.name)}, take one of his grades for your ${buildWhat}.</p>
${p.rows.map(r => card(sport, r, head(r))).join('\n')}
${mates.length ? `<h2>More ${esc(x.kind === 'legend' && sport.id === 'soccer' ? `${team} legends` : team)}</h2>
<ul class="links">${mates.map(r => `<li><a href="${playerPath(sport, r.person)}">${esc(r.row.name)}</a><span>${esc(r.posShort)} · best ${letter(topOf(r)[0].g)}</span></li>`).join('')}</ul>` : ''}
`
  const t = sport.teams.find(tt => tt.slug === x.teamSlug)
  const crumbs = [...crumbBase(sport), [team, teamPath(sport, t)], [p.name, playerPath(sport, p)]]
  return page({ sport, path: playerPath(sport, p), title, desc, body, crumbs, image: p.photo })
}

function gradeTable(sport, rows, types) {
  return `<div class="tbl-wrap"><table>
<thead><tr><th>PLAYER</th><th>POS</th>${types.map(t => `<th class="gc" title="${esc(sport.attr[t].label)}">${esc(sport.attr[t].shortLabel)}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(r => `<tr><td class="nm"><a href="${playerPath(sport, r.person)}">${esc(r.row.name)}</a></td><td>${esc(r.posShort)}</td>${types.map(t => { const g = r.row.attrs[t]; return g == null ? '<td class="gc">&ndash;</td>' : `<td class="gc g-${gClass(g)}">${letter(g)}</td>` }).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p class="tbl-note">${types.map(t => `${sport.attr[t].shortLabel} ${sport.attr[t].label}`).join(' · ')}</p>`
}

function teamPage(sport, t) {
  const isNation = t.kind === 'legend'
  const sections = []
  if (sport.id === 'soccer') {
    const rows = [...t.rows].sort((a, b) => avgOf(b) - avgOf(a))
    sections.push(gradeTable(sport, rows, rows[0].types))
  } else {
    const part = (kind, side, h) => {
      const rows = t.rows.filter(r => r.kind === kind && r.side === side).sort((a, b) => avgOf(b) - avgOf(a))
      if (rows.length) sections.push(`<h2>${h}</h2>${gradeTable(sport, rows, rows[0].types)}`)
    }
    part('current', 'bat', '2026 hitters'); part('current', 'pit', '2026 pitchers')
    part('legend', 'bat', 'Franchise legends: hitters'); part('legend', 'pit', 'Franchise legends: pitchers')
  }
  const n = new Set(t.rows.map(r => r.person)).size
  const h1 = isNation ? `${t.name} World Cup legends` : `${t.name} player ratings`
  const title = isNation ? `${t.name} World Cup Legends Ratings | Build-A-Player Soccer` : `${t.name} Player Ratings | Build-A-Player ${sport.label}`
  const best = [...t.rows].sort((a, b) => avgOf(b) - avgOf(a)).slice(0, 3).map(r => r.row.name)
  const desc = clip(isNation
    ? `Build-A-Player grades for ${n} ${t.name} World Cup legends, each at his peak: ${best.join(', ')} and more. Every trait on the F-to-S scale.`
    : `Build-A-Player ${sport.label.toLowerCase()} ratings for ${n} ${t.name} players: ${best.join(', ')} and more. Every trait on the F-to-S scale.`, 160)
  const lede = isNation
    ? `${n} of ${t.name}'s World Cup greats are on the ${sport.label.toLowerCase()} wheel, each graded at his peak. Spin one and take a single trait for your build.`
    : sport.id === 'soccer'
      ? `${n} ${t.name} players are in the ${t.group === 'World Cup legends' ? '' : `${t.group} `}pool. Their grades are below, best overall profile first.`
      : `${t.name}: the 2026 lineup core and pitching staff, plus the franchise's legends at their best with the club. Best overall profile first in each group.`
  const body = `
<p class="kicker">${esc(t.group.toUpperCase())}</p>
<h1>${esc(h1)}</h1>
<p class="lede">${esc(lede)}</p>
<a class="cta" href="${sport.path}">BUILD A ${sport.label.toUpperCase()} PLAYER</a>
${sections.join('\n')}
`
  const crumbs = [...crumbBase(sport), [t.name, teamPath(sport, t)]]
  return page({ sport, path: teamPath(sport, t), title, desc, body, crumbs })
}

function hubPage(sport) {
  const groups = sport.teamGroups.map(g => [g, sport.teams.filter(t => t.group === g).sort((a, b) => a.name.localeCompare(b.name))]).filter(([, l]) => l.length)
  const allRows = sport.people.flatMap(p => p.rows)
  const traits = sport.traits ?? Object.keys(sport.attr)
  const leaders = traits.map(t => {
    const rows = allRows.filter(r => r.types.includes(t) && r.row.attrs[t] === 11)
    const uniq = [...new Map(rows.map(r => [r.person, r])).values()].sort((a, b) => avgOf(b) - avgOf(a))
    return [t, uniq]
  }).filter(([, l]) => l.length)
  const isSoc = sport.id === 'soccer'
  const title = isSoc ? 'Soccer Player Ratings: Every Club and World Cup Legend | Build-A-Player' : 'Baseball Player Ratings: All 30 MLB Teams and Franchise Legends | Build-A-Player'
  const desc = isSoc
    ? `Build-A-Player grades for ${sport.people.length} soccer players: Champions League and top-league attackers and midfielders, plus World Cup legends, on the F-to-S scale.`
    : `Build-A-Player grades for ${sport.people.length} baseball players: every club's 2026 lineup core and pitching staff, plus franchise legends, on the F-to-S scale.`
  const body = `
<p class="kicker">${sport.label.toUpperCase()}</p>
<h1>${sport.label} player ratings</h1>
<p class="lede">${isSoc
    ? `Every forward and midfielder on the Build-A-Player soccer wheel, graded on nine traits: ${traits.map(t => sport.attr[t].label).join(', ')}. The club grades come from the last two seasons of match data; the World Cup legends are graded at their peak.`
    : `Every player on the Build-A-Player baseball wheel. Hitters are graded on ${sport.bat.map(t => sport.attr[t].label).join(', ')}. Pitchers on ${sport.pit.map(t => sport.attr[t].label).join(', ')}. Current players are graded on the 2025 and 2026 seasons; legends on their years with the club.`}</p>
<h2>The scale</h2>
<ul class="scale">${GRADES.map((l, g) => `<li class="g-${gClass(g)}">${l}</li>`).join('')}</ul>
<p>Grades are cut on percentiles of the pool. S is the top 1.5 percent in a trait, a handful of players each; an everyday regular sits around C+ to B.</p>
<a class="cta" href="${sport.path}">BUILD A ${sport.label.toUpperCase()} PLAYER</a>
<h2>${isSoc ? 'Clubs and nations' : 'Teams'}</h2>
<div class="groups">${groups.map(([g, l]) => `<h3>${esc(g)}</h3><ul class="links">${l.map(t => `<li><a href="${teamPath(sport, t)}">${esc(t.name)}</a><span>${new Set(t.rows.map(r => r.person)).size} players</span></li>`).join('')}</ul>`).join('\n')}</div>
<h2>S grades by trait</h2>
<div class="groups">${leaders.map(([t, l]) => `<h3>${esc(sport.attr[t].label)}</h3><ul class="links">${l.map(r => `<li><a href="${playerPath(sport, r.person)}">${esc(r.row.name)}</a><span>${esc(r.teamName)}${r.kind === 'legend' ? ' (legend)' : ''}</span></li>`).join('')}</ul>`).join('\n')}</div>
`
  const extraLd = ld({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: `${SITE}${sport.path}/ratings`, description: desc,
    isPartOf: { '@type': 'WebSite', name: 'Build-A-Player', url: SITE } })
  return page({ sport, path: `${sport.path}/ratings`, title, desc, body, crumbs: crumbBase(sport), extraLd })
}

// ── write them ──────────────────────────────────────────────────────────────
const urls = []
for (const sport of sports) {
  // team slugs must not meet each other or a player's
  const tset = new Map()
  for (const t of sport.teams) { if (tset.has(t.slug)) throw new Error(`seo-ratings: team slug ${t.slug} twice`); tset.set(t.slug, t) }
  for (const p of sport.people) if (tset.has(p.slug)) throw new Error(`seo-ratings: ${p.slug} is a team and a player`)
  // where each row's average sits in the pool (for the write-up's last line)
  const avgs = sport.people.flatMap(p => p.rows).map(avgOf).sort((a, b) => b - a)
  const rankOf = x => avgs.findIndex(a => a <= avgOf(x) + 1e-9) / avgs.length
  const dir = `dist/${sport.id}/ratings`
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const titles = new Set()
  const out = (path, html) => {
    const t = html.match(/<title>([^<]*)<\/title>/)[1]
    if (titles.has(t)) throw new Error(`seo-ratings: title used twice: ${t}`)
    titles.add(t); writeFileSync(path, html)
  }
  out(`dist/${sport.id}/ratings.html`, hubPage(sport))
  urls.push([`${sport.path}`, '0.9', 'weekly'], [`${sport.path}/ratings`, '0.8', 'weekly'])
  for (const t of sport.teams.filter(tt => tt.rows.length)) { out(`${dir}/${t.slug}.html`, teamPage(sport, t)); urls.push([teamPath(sport, t), '0.6', 'monthly']) }
  for (const p of sport.people) { out(`${dir}/${p.slug}.html`, playerPage(sport, p, rankOf)); urls.push([playerPath(sport, p), '0.5', 'monthly']) }
  console.log(`seo-ratings: ${sport.id}: hub, ${sport.teams.filter(tt => tt.rows.length).length} team pages, ${sport.people.length} player pages`)
}

// ── the sitemap: the live sports' pages after the site's own ────────────────
if (existsSync('dist/sitemap.xml')) {
  let xml = readFileSync('dist/sitemap.xml', 'utf8')
  const day = new Date().toISOString().slice(0, 10)
  const have = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]))
  const add = urls.filter(([u]) => !have.has(SITE + u)).map(([u, pr, cf]) =>
    `  <url>\n    <loc>${SITE}${encodeURI(u)}</loc>\n    <lastmod>${day}</lastmod>\n    <changefreq>${cf}</changefreq>\n    <priority>${pr}</priority>\n  </url>`)
  xml = xml.replace(/<\/urlset>\s*$/, `${add.join('\n')}\n</urlset>\n`)
  writeFileSync('dist/sitemap.xml', xml)
  console.log(`seo-ratings: sitemap.xml +${add.length} URLs`)
}
