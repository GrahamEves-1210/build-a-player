// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// Pager: swipeable pages under a Segmented header (app overhaul, owner 12-02). Styles: ../ovh-kit.css (ovh-pager*).
// The pages sit side by side in a native scroll-snap track: a swipe turns the page (the header follows), a tap on the
// header glides there. Each page fills the room it's given; a page with a true list scrolls by itself (vertical) and
// the page never scrolls as a whole. Only the page on screen and its neighbours are mounted (lazy: true).
//
//   <Pager pages={[{ key: 'season', label: 'Season', node: <Season/> }, { key: 'stats', label: 'Stats', node: <Stats/> }]}
//          index={i} onIndex={setI} />
//
// Props
//   pages      [{ key, label, node, badge?, scroll? (bool: the page is one inner scroller) }]
//   index      the page on screen (controlled; omit for uncontrolled)
//   onIndex    fn(i)
//   header     'seg' (default: a Segmented over the pages) | 'line' (underlined text tabs) | 'dots' | 'none'
//   lazy       bool (default true)
//   id         unique id for the header's thumb when two pagers are on screen
//   className  string
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react'
import Segmented from './Segmented'
import '../ovh-kit.css'

const cx = (...a) => a.filter(Boolean).join(' ')

export default function Pager({ pages, index: ctrl = null, onIndex = null, header = 'seg', lazy = true, id = 'pager', className = '' }) {
  const [own, setOwn] = useState(0)
  const index = Math.max(0, Math.min(pages.length - 1, ctrl ?? own))
  const setIndex = i => { if (ctrl == null) setOwn(i); onIndex?.(i) }
  const track = useRef(null)
  const fromSwipe = useRef(false)
  const [seen, setSeen] = useState(() => new Set([index]))

  // the header (or the parent) moved the index: glide the track there
  useEffect(() => {
    setSeen(s => (s.has(index) ? s : new Set(s).add(index)))
    if (fromSwipe.current) { fromSwipe.current = false; return }
    const el = track.current
    if (!el) return
    const reduce = document.documentElement.classList.contains('bap-reduce-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: index * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
  }, [index])

  // a swipe settled on a page: tell the header
  useEffect(() => {
    const el = track.current
    if (!el) return undefined
    let t = 0
    const on = () => {
      clearTimeout(t)
      t = setTimeout(() => {
        const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
        if (i !== index) { fromSwipe.current = true; setIndex(i) }
      }, 90)
    }
    el.addEventListener('scroll', on, { passive: true })
    return () => { clearTimeout(t); el.removeEventListener('scroll', on) }
  }) // (every render: it closes over the index)

  const opts = pages.map((p, i) => ({ key: String(i), label: p.label, badge: p.badge }))
  return (
    <div className={cx('ovh-pager', className)}>
      {pages.length > 1 && (header === 'seg' || header === 'line') && (
        <Segmented id={id} options={opts} value={String(index)} onChange={k => setIndex(+k)} variant={header === 'line' ? 'line' : 'track'} size="sm" className="ovh-pager-head" />
      )}
      <div className="ovh-pager-track" ref={track}>
        {pages.map((p, i) => (
          <div key={p.key} className={cx('ovh-pager-page', p.scroll !== false && 'ovh-scroll')} aria-hidden={i !== index}>
            {!lazy || seen.has(i) || Math.abs(i - index) <= 1 ? p.node : null}
          </div>
        ))}
      </div>
      {pages.length > 1 && header === 'dots' && (
        <div className="ovh-pager-dots">{pages.map((p, i) => <button key={p.key} type="button" className={i === index ? 'is-on' : ''} onClick={() => setIndex(i)} aria-label={p.label} />)}</div>
      )}
    </div>
  )
}
