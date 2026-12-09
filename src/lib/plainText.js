// AN ERA'S SECOND CLUB OF A CITY carries a word joiner (U+2060, nothing on screen) after its city in its full name
// (lib/era.js SAME_CITY), so the app's term map (lib/appTerms.js) can tell 1966's New York Jets from today's. The mark
// is the engine's: it stays in the saves (the app reads it back), and never leaves in words anyone reads, copies,
// shares or searches. plain(): any text, without it. The app's term map takes it out last (appSafe); the website,
// which never runs that, takes it out on the way to the page, a canvas, the share sheet and the clipboard
// (installPlainText: once an era's file is in, lib/era.js noteClubs). Text without it passes as it was.
export const WJ = '\u2060'
export const plain = s => (typeof s === 'string' && s.includes(WJ) ? s.split(WJ).join('') : s)
let installed = false
export function installPlainText() {
  if (installed || typeof window === 'undefined' || typeof Document === 'undefined') return
  installed = true
  // (the share sheet and the clipboard, in every build: the clean build's term map covers the share sheet, not the app's)
  try {
    if (navigator.share) { const share = navigator.share.bind(navigator); navigator.share = d => share(d && typeof d === 'object' ? { ...d, title: plain(d.title), text: plain(d.text) } : d) }
    const cb = navigator.clipboard
    if (cb?.writeText) { const w = cb.writeText.bind(cb); cb.writeText = t => w(plain(t)) }
  } catch {}
  // (the app and the clean build: the page and the canvas are the term map's, lib/appTerms.js appSafe)
  if (globalThis.__appSafe) return
  const create = Document.prototype.createTextNode
  Document.prototype.createTextNode = function (t) { return create.call(this, plain(t)) }
  const wrap = (proto, prop) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop)
    if (!d?.set) return
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, plain(v)) } })
  }
  wrap(Node.prototype, 'nodeValue'); wrap(CharacterData.prototype, 'data'); wrap(Node.prototype, 'textContent'); wrap(Document.prototype, 'title')
  const setAttr = Element.prototype.setAttribute
  Element.prototype.setAttribute = function (name, value) { return setAttr.call(this, name, plain(value)) }
  for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) {
    if (!C) continue
    for (const m of ['fillText', 'strokeText', 'measureText']) { const fn = C.prototype[m]; if (fn) C.prototype[m] = function (text, ...rest) { return fn.call(this, plain(text), ...rest) } }
  }
}
