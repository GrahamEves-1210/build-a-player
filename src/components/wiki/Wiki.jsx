import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import './wiki.css'
import { PAGES, SEARCH_INDEX, POOLS, useLazyPools } from './WikiPages'
import { fmtDate } from '../RatingsTable'
import SiteFooter from '../SiteFooter'
import { NEW_WORDMARK, WM_LINE } from '../../lib/wordmark'

// The Build-A-Player Wiki: its own page, with its own header, search and page
// list, and none of the game's chrome. Pages live at /wiki and
// /wiki/<slug>; the shell owns that routing (App only knows "the wiki is open").

const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : null
export const wikiPath = slug => (slug === 'main' ? '/wiki' : `/wiki/${slug}`)
// pages folded into others (12-03): their old addresses open the page that took them in (public/_redirects 301s them too)
const MOVED = { faq: ['main'], seasons: ['gameplay', 'seasons'], leaderboards: ['rewards', 'leaderboards'], 'behind-the-scenes': ['main'], ratings: ['main'] }   // (the player ratings page is gone: owner 12-15, it gave the grades away)
export const slugFromPath = path => {
  const m = /^\/wiki\/?([a-z0-9-]*)/.exec(path || '')
  const s = m?.[1] || 'main'
  return PAGES.some(p => p.slug === s) ? s : MOVED[s]?.[0] ?? 'main'
}
// a section's heading: some pages load their numbers first, so keep looking for a moment until it's there
function scrollToId(id, tries = 25) {
  const el = document.getElementById(id)
  if (el) { el.scrollIntoView({ block: 'start' }); return }
  if (tries > 0) setTimeout(() => scrollToId(id, tries - 1), 120)
}
const readLocation = () => ({ slug: slugFromPath(window.location.pathname), query: new URLSearchParams(window.location.search).get('q') || '', pool: new URLSearchParams(window.location.search).get('pool') || 'qb' })

export default function Wiki({ onExit }) {
  const [loc, setLoc] = useState(readLocation)
  const [search, setSearch] = useState('')
  const [navOpen, setNavOpen] = useState(false)
  const searchRef = useRef(null)
  const rootRef = useRef(null)                // desktop: the wiki is its own scroll container; phones: the page scrolls (wiki.css)
  const page = PAGES.find(p => p.slug === loc.slug) ?? PAGES[0]

  const go = (slug, opts = {}) => {
    const qs = new URLSearchParams()
    if (opts.query) qs.set('q', opts.query)
    if (opts.pool) qs.set('pool', opts.pool)
    const path = wikiPath(slug) + (qs.toString() ? `?${qs}` : '') + (opts.hash ? `#${opts.hash}` : '')
    if (window.location.pathname + window.location.search + window.location.hash !== path) window.history.pushState({}, '', path)
    setLoc({ slug, query: opts.query || '', pool: opts.pool || 'qb' }); setNavOpen(false); setSearch('')
    if (opts.hash) setTimeout(() => scrollToId(opts.hash), 60)
    else {
      const el = rootRef.current
      if (el && el.scrollHeight > el.clientHeight + 1) el.scrollTo({ top: 0, behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }
  useEffect(() => {
    const onPop = () => setLoc(readLocation())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // a hash in the URL on arrival (shared section link); an old page's address is swapped for the page that has it now
  useEffect(() => {
    const old = /^\/wiki\/([a-z0-9-]+)/.exec(window.location.pathname)?.[1]
    const to = old && !PAGES.some(p => p.slug === old) ? MOVED[old] : null
    if (to) window.history.replaceState({}, '', wikiPath(to[0]) + window.location.search + (to[1] ? `#${to[1]}` : window.location.hash))
    const h = window.location.hash.slice(1); if (h) setTimeout(() => scrollToId(h), 120)
  }, []) // eslint-disable-line

  const lazyIn = useLazyPools(search.trim().length >= 2)   // (soccer's players join the search once they load)
  const results = useMemo(() => {
    const s = search.trim().toLowerCase()
    if (s.length < 2) return null
    // a section whose title matches outranks a page that only mentions the word
    const score = e => { const m = (e.label.toLowerCase().includes(s) ? 2 : 0) + ((e.keywords || '').toLowerCase().includes(s) ? 1 : 0); return m ? m + (e.anchor ? 0.5 : 0) : 0 }
    const sections = SEARCH_INDEX.map(e => [e, score(e)]).filter(([, sc]) => sc > 0).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([e]) => e)
    const seen = new Set()
    const players = []
    for (const p of []) for (const x of [...p.players, ...p.legends]) {   // (no player search: the ratings page is gone)
      if (players.length >= 6) break
      if (x.name.toLowerCase().includes(s) && !seen.has(x.name + p.id)) { seen.add(x.name + p.id); players.push({ name: x.name, team: x.team, pool: p }) }
    }
    return { sections, players }
  }, [search, lazyIn])

  const title = page.slug === 'main' ? 'Build-A-Player Wiki' : `${page.title} | Build-A-Player Wiki`
  return (
    <div className="wk" ref={rootRef}>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={page.description} />
        <link rel="canonical" href={`https://build-a-player.com${wikiPath(page.slug)}`} />
      </Helmet>

      <header className="wk-top">
        <a className="wk-brand" href="/wiki" onClick={e => { e.preventDefault(); go('main') }}>
          {!NEW_WORDMARK && <img src="/bap-mark.webp" alt="" />}
          {/* (the website: the name in the owner's new lettering, lib/wordmark.js; the app keeps it in type) */}
          {NEW_WORDMARK
            ? <img className="wk-brand-wm" src={WM_LINE.src} srcSet={WM_LINE.srcSet} sizes={WM_LINE.sizes} width={WM_LINE.w} height={WM_LINE.h} alt="Build-A-Player" draggable={false} />
            : <b>Build-A-Player</b>}
          <span>Wiki</span>
        </a>
        <div className="wk-search">
          <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search" aria-label="Search the wiki"
            onKeyDown={e => { if (e.key === 'Escape') setSearch(''); if (e.key === 'Enter' && results) { const r = results.sections[0]; if (r) go(r.slug, { hash: r.anchor || undefined });  } }} />
          {results && (
            <div className="wk-search-results" role="listbox">
              {results.sections.length > 0 && <div className="wk-search-group">Pages</div>}
              {results.sections.map(r => <button key={`${r.slug}-${r.anchor}`} className="wk-search-hit" onClick={() => go(r.slug, { hash: r.anchor || undefined })}><b>{r.label}</b>{r.anchor && <small>{r.page}</small>}</button>)}
              {results.players.length > 0 && <div className="wk-search-group">Players</div>}
              {results.players.map(r => <button key={`${r.pool.id}-${r.name}`} className="wk-search-hit" onClick={() => go('ratings', { query: r.name, pool: r.pool.id })}><b>{r.name}</b><small>{r.team}, {r.pool.label}</small></button>)}
              {results.sections.length === 0 && results.players.length === 0 && <div className="wk-search-empty">No results.</div>}
            </div>
          )}
        </div>
        <a className="wk-exit" href="/" onClick={e => { e.preventDefault(); onExit() }}>Back to the game</a>
        <button className="wk-burger" onClick={() => setNavOpen(o => !o)} aria-label="Pages" aria-expanded={navOpen}>{navOpen ? 'Close' : 'Menu'}</button>
      </header>

      <div className="wk-body">
        <aside className={`wk-side${navOpen ? ' is-open' : ''}`}>
          <nav className="wk-nav" aria-label="Wiki pages">
            <ul>
              {PAGES.map(p => <li key={p.slug} className={p.slug === page.slug ? 'is-on' : ''}><a href={wikiPath(p.slug)} aria-current={p.slug === page.slug ? 'page' : undefined} onClick={e => { e.preventDefault(); go(p.slug) }}>{p.title}</a></li>)}
              <li className="wk-nav-game"><a href="/" onClick={e => { e.preventDefault(); onExit() }}>Back to the game</a></li>
            </ul>
          </nav>
        </aside>

        <main className="wk-main">
          <article className="wk-article">
            <h1 className="wk-h1">{page.heading ?? page.title}</h1>
            <page.Component go={go} query={loc.query} pool={loc.pool} />
            <footer className="wk-foot">
              <p>Updated {fmtDate(BUILD_DATE)}. Build-A-Player is an independent fan game, not affiliated with any league, team or player.</p>
            </footer>
          </article>
        </main>
      </div>
      {/* the site's footer under the wiki, as on every other page (nothing in the app) */}
      <SiteFooter sport="nfl" />
    </div>
  )
}
