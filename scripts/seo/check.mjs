// Checks the built search pages in dist (after a build; SEO_FORCE=all to have both sports):
// every JSON-LD block parses, titles and canonicals are unique, every internal link resolves to a file the way
// Cloudflare Pages serves it (/a/b -> a/b.html), and the sitemap's URLs all exist.
//   node scripts/seo/check.mjs
import { readFileSync, readdirSync, statSync, existsSync } from 'fs'
import { join } from 'path'

const pages = []
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!['assets', 'headshots', 'logos'].includes(f)) walk(p) } else if (/\.html$/.test(f)) pages.push(p) } }
for (const s of ['soccer', 'baseball']) { if (existsSync(`dist/${s}`)) walk(`dist/${s}`); if (existsSync(`dist/${s}.html`)) pages.push(`dist/${s}.html`) }
const resolves = href => {
  const u = decodeURI(href.split(/[?#]/)[0])
  if (u === '/') return true
  return [`dist${u}`, `dist${u}.html`].some(p => existsSync(p) && statSync(p).isFile())
}
const titles = new Map(), canon = new Map(), bad = []
let ldCount = 0, links = 0
for (const p of pages) {
  const html = readFileSync(p, 'utf8')
  const t = html.match(/<title>([^<]*)<\/title>/)?.[1]
  const c = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  if (!t || !c) bad.push(`${p}: no title or canonical`)
  if (titles.has(t)) bad.push(`${p}: title also on ${titles.get(t)}`); titles.set(t, p)
  if (canon.has(c)) bad.push(`${p}: canonical also on ${canon.get(c)}`); canon.set(c, p)
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); ldCount++ } catch (e) { bad.push(`${p}: JSON-LD ${e.message}`) }
  }
  for (const m of html.matchAll(/href="(\/[^"]*)"/g)) {
    if (/\.(css|ico|png|webp|woff2)(\?|$)/.test(m[1]) || m[1].startsWith('/wiki') || m[1] === '/bucket') continue
    links++
    if (!resolves(m[1])) bad.push(`${p}: broken link ${m[1]}`)
  }
}
const sm = readFileSync('dist/sitemap.xml', 'utf8')
const locs = [...sm.matchAll(/<loc>https:\/\/build-a-player\.com([^<]*)<\/loc>/g)].map(m => m[1]).filter(u => /^\/(soccer|baseball)/.test(u))
for (const u of locs) if (!resolves(decodeURI(u))) bad.push(`sitemap: ${u} has no page`)
console.log(`${pages.length} pages, ${ldCount} JSON-LD blocks, ${links} internal links, ${locs.length} soccer/baseball sitemap URLs`)
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); console.log(`${bad.length} problems`); process.exit(1) }
console.log('all good')
