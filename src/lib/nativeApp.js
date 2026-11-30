// The phone app only (main.jsx calls it when IS_APP). The JS half of styles/native-app.css.
//
// 1. Sticky hover: a phone's WebView keeps a button's :hover look after a tap until you tap somewhere else, a
//    giveaway that it's a web page. A finger has no hover, so the app drops every :hover selector from the
//    stylesheets (the ones loaded now and every one a screen loads later). Tap-to-show tooltips keep theirs.
// 2. The scrollbar shows only while something scrolls: .na-scrolling on the scroller, off a moment after it stops.

const KEEP = /tooltip/i   // (a tap opens these through :hover)

// split a selector list on its top-level commas (not the ones inside :is(), :not(), ...)
function splitSelectors(sel) {
  const out = []; let depth = 0, start = 0
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i]
    if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    else if (c === ',' && depth === 0) { out.push(sel.slice(start, i)); start = i + 1 }
  }
  out.push(sel.slice(start))
  return out
}

function stripRules(list) {
  if (!list) return
  for (let i = list.cssRules.length - 1; i >= 0; i--) {
    const r = list.cssRules[i]
    if (r.selectorText && r.selectorText.includes(':hover')) {
      const keep = splitSelectors(r.selectorText).filter(s => !s.includes(':hover') || KEEP.test(s))
      if (!keep.length) { list.deleteRule(i); continue }
      if (keep.length !== splitSelectors(r.selectorText).length) r.selectorText = keep.join(',')
    }
    if (r.cssRules) { try { stripRules(r) } catch {} }   // @media, @supports, @layer, nesting
  }
}

const done = new WeakSet()
function stripSheet(sheet) {
  if (!sheet || done.has(sheet)) return
  try { stripRules(sheet); done.add(sheet) } catch {}   // (a cross-origin sheet, the fonts, can't be read: no hovers there)
}
function stripAll() { for (const s of document.styleSheets) stripSheet(s) }

export function initNativeApp() {
  if (typeof document === 'undefined') return
  stripAll()
  // screens load their CSS later (a <link> per lazy chunk; a <style> in the dev server, rewritten on every edit)
  new MutationObserver(muts => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeName === 'LINK') n.addEventListener('load', () => stripSheet(n.sheet), { once: true })
        if (n.nodeName === 'LINK' || n.nodeName === 'STYLE') stripSheet(n.sheet)
      }
      if (m.type === 'characterData' || (m.target?.nodeName === 'STYLE')) stripSheet(m.target.nodeName === 'STYLE' ? m.target.sheet : m.target.parentNode?.sheet)
    }
  }).observe(document.head, { childList: true, subtree: true, characterData: true })

  // the scrollbar while scrolling
  const timers = new WeakMap()
  document.addEventListener('scroll', e => {
    const el = e.target === document ? document.documentElement : e.target
    if (!el?.classList) return
    if (!timers.has(el)) el.classList.add('na-scrolling')
    else clearTimeout(timers.get(el))
    timers.set(el, setTimeout(() => { el.classList.remove('na-scrolling'); timers.delete(el) }, 700))
  }, { capture: true, passive: true })
}
