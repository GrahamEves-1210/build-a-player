// Rendered on the server at build time by scripts/prerender-pages.mjs (through Vite's ssrLoadModule, so the wiki's
// own components, data and switches are used exactly as the site bundles them). Returns static HTML for:
//   the wiki's pages (the page's own component, as the wiki shows it), About, Privacy and Terms.
// What it returns goes inside #root in a .seo-prerender wrapper; React replaces it when the app mounts.
import { renderToStaticMarkup } from 'react-dom/server'
import { HelmetProvider } from 'react-helmet-async'
import { PAGES, POOLS } from '../../src/components/wiki/WikiPages'
import { ssrModsReady } from '../../src/components/wiki/wikiBits'
import { faqItems } from '../../src/components/wiki/wikiFaq'
import AboutPage from '../../src/components/AboutPage'
import PrivacyPage from '../../src/components/PrivacyPage'
import TermsPage from '../../src/components/TermsPage'
import * as copy from '../../src/lib/siteCopy'

const noop = () => {}
const wikiPath = slug => (slug === 'main' ? '/wiki' : `/wiki/${slug}`)

// soccer's (and baseball's) pools load on demand in the browser: load them now so the counts and tables are full
async function loadLazyPools() {
  for (const p of POOLS.filter(x => x.lazy && !x.players.length)) {
    const [players, legends] = await p.lazy()
    p.players = players; p.legends = legends
  }
}

function WikiArticle({ page }) {
  const C = page.Component
  return (
    <>
      <nav aria-label="Wiki pages"><a href="/wiki">Build-A-Player Wiki</a>: {PAGES.map((p, i) => <span key={p.slug}>{i > 0 && ' · '}<a href={wikiPath(p.slug)}>{p.title}</a></span>)}</nav>
      <article>
        <h1>{page.heading ?? page.title}</h1>
        <C go={noop} query="" pool="qb" />
        <footer><p>{copy.SITE_SUMMARY}</p><p>{copy.NOT_AFFILIATED}</p><p><a href="/">Play Build-A-Player</a> · <a href="/bucket">Build-A-Bucket</a> · <a href="/soccer">Soccer</a> · <a href="/about">About</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p></footer>
      </article>
    </>
  )
}

export async function renderWiki() {
  await loadLazyPools()
  // first pass starts the modules the pages read their numbers from (useMod), the second renders with them in
  for (const p of PAGES) renderToStaticMarkup(<WikiArticle page={p} />)
  await ssrModsReady()
  return PAGES.map(p => ({
    slug: p.slug, path: wikiPath(p.slug), title: p.slug === 'main' ? 'Build-A-Player Wiki' : `${p.title} - Build-A-Player Wiki`,
    description: p.description, html: renderToStaticMarkup(<WikiArticle page={p} />),
  }))
}
// the questions Home's text answers (the wiki has no Questions page since 12-03)
export const homeFaq = () => faqItems().map(({ q, a }) => [q, a])

export function renderLegal() {
  const r = El => renderToStaticMarkup(<HelmetProvider context={{}}><El onBack={noop} onPrivacy={noop} /></HelmetProvider>)
  return { about: r(AboutPage), privacy: r(PrivacyPage), terms: r(TermsPage) }
}

export { copy }
