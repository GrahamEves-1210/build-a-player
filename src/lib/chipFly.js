// A tapped trait chip flies to its spot on the figure, and the dashed drop ring that shows while dragging a chip
// flashes there once as it lands (owner 12-15). SpinScreen's Chip notes where the tap came from (noteChipTap); the
// figure plays the flight when that slot fills (flyChipTo). One short flight, nothing left running afterwards.
// (bare DOM and the Web Animations API: no React state, so a tap costs no extra renders)
let pending = null

export function noteChipTap(el) {
  if (!el) return
  pending = { el, rect: el.getBoundingClientRect(), at: performance.now() }
}

export function flyChipTo(dot) {
  const p = pending
  pending = null
  if (!p || !dot || performance.now() - p.at > 900) return
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const to = dot.getBoundingClientRect()
  if (!to.width || to.bottom < 0 || to.top > window.innerHeight) return
  // on a phone the spin sheet hangs over the top of the figure: with the spot covered, the chip goes to its slot in
  // the bar instead (AppBuildTray's .is-fresh slot, marked a few frames later), with no ring
  const fig = dot.closest('.cz-layer')?.parentElement
  const hit = document.elementFromPoint(to.left + to.width / 2, to.top + to.height / 2)
  if (fig && hit && !fig.contains(hit)) {
    let tries = 0
    const look = () => {
      const slot = document.querySelector('.drop-slots .ag-slot.is-fresh')
      if (slot) fly(p, slot.getBoundingClientRect(), 0.3)
      else if (++tries < 12) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
    return 'bar'
  }
  fly(p, to, 0.16)
  ring(dot)
  return 'figure'
}

// The figure takes the hit as the chip lands (owner 12-15, in place of the tilt): it's nudged a few pixels away from
// the spot it was struck and springs back with a touch of overshoot, flat (no turn), while the hit limb lights up: a
// wash of colour runs out through the body from the impact point, held inside the figure's outline, and fades.
// (Silhouette.jsx calls this when flyChipTo says the chip went to the figure)
export const LAND_MS = 210
export function impactTilt(fig, dot, color = '#62e29f') {
  if (!fig || !dot || typeof fig.animate !== 'function') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const f = fig.getBoundingClientRect(), d = dot.getBoundingClientRect()
  if (!f.width || !f.height) return
  const cx = d.left + d.width / 2, cy = d.top + d.height / 2
  const nx = Math.max(-1, Math.min(1, (cx - (f.left + f.width / 2)) / (f.width / 2)))
  const ny = Math.max(-1, Math.min(1, (cy - (f.top + f.height / 2)) / (f.height / 2)))
  // a slot near the middle still gives a clear knock: at least half strength on each axis
  const push = v => Math.sign(v || 1) * Math.max(0.5, Math.abs(v))
  const sx = push(nx), sy = push(ny)
  const at = k => `translate(${(-sx * 4 * k).toFixed(2)}px, ${(-sy * 3 * k).toFixed(2)}px)`
  // the figure is several stacked siblings (base image, paint overlay, the 3D light layers): every one of them moves
  // together, while the dots, lines and cards stay put
  const parts = [...(fig.parentElement?.children || [fig])].filter(el =>
    !/^(STYLE|BUTTON|SCRIPT)$/.test(el.tagName) && !el.matches('.cz-layer, .cz-lines-svg') && el.getBoundingClientRect().width > 0)
  for (const el of parts) {
    el.animate([
      { transform: at(0) },
      { transform: at(1), offset: 0.22, easing: 'ease-out' },
      { transform: at(-0.3), offset: 0.6, easing: 'ease-in-out' },
      { transform: at(0) },
    ], { duration: 360, composite: 'add' })   // added to the figure's own scale, never in place of it
  }
  wash(fig, cx - f.left, cy - f.top, color)
}

// the light running through the body: a disc of the grade's colour growing from the hit, masked to the figure's own
// outline (its biggest image), then gone
function wash(fig, x, y, color) {
  const imgs = [...fig.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth && i.offsetWidth > 0)
  const base = imgs.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight)[0]
  if (!base || !base.parentElement) return
  // laid out in the image's own box, beside it (the figure is drawn scaled: screen measurements put it off the body);
  // the hit point carried into that box's own units
  const fr = fig.getBoundingClientRect(), br = base.getBoundingClientRect()
  const k = br.width / base.offsetWidth || 1
  x = (x + fr.left - br.left) / k; y = (y + fr.top - br.top) / k
  const box = document.createElement('div')
  const src = `url("${base.currentSrc || base.src}")`
  // the mask drawn the way the image is (object-fit contain, centred, on the 3D figure)
  const cs = getComputedStyle(base)
  const fit = cs.objectFit === 'contain' || cs.objectFit === 'cover' ? cs.objectFit : '100% 100%'
  const pos = cs.objectPosition || 'center'
  Object.assign(box.style, {
    position: 'absolute', left: `${base.offsetLeft}px`, top: `${base.offsetTop}px`, width: `${base.offsetWidth}px`, height: `${base.offsetHeight}px`,
    pointerEvents: 'none', zIndex: '60', overflow: 'hidden', transform: cs.transform !== 'none' ? cs.transform : '', transformOrigin: cs.transformOrigin,
    WebkitMaskImage: src, maskImage: src, WebkitMaskSize: fit, maskSize: fit, WebkitMaskPosition: pos, maskPosition: pos, WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
  })
  const W = base.offsetWidth, H = base.offsetHeight
  const r = Math.max(W, H) * 0.5
  const disc = document.createElement('div')
  Object.assign(disc.style, {
    position: 'absolute', left: `${x - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px`,
    borderRadius: '50%', background: `radial-gradient(circle, ${color} 0%, ${color} 48%, transparent 72%)`,
  })
  box.appendChild(disc)
  base.parentElement.appendChild(box)
  const a = disc.animate([
    { transform: 'scale(0.22)', opacity: 0.95 },
    { transform: 'scale(0.55)', opacity: 0.85, offset: 0.3 },
    { transform: 'scale(0.95)', opacity: 0.45, offset: 0.65 },
    { transform: 'scale(1.25)', opacity: 0 },
  ], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' })
  a.onfinish = a.oncancel = () => box.remove()
}

function fly(p, to, endScale) {
  const from = p.rect
  if (!to.width || !from.width) return
  const tx = to.left + to.width / 2 - (from.left + from.width / 2)
  const ty = to.top + to.height / 2 - (from.top + from.height / 2)
  // the chip itself, lifted off the list
  const ghost = p.el.cloneNode(true)
  ghost.classList.add('chip-fly')
  Object.assign(ghost.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    margin: '0', zIndex: '9999', pointerEvents: 'none', boxSizing: 'border-box',
  })
  document.body.appendChild(ghost)
  const a = ghost.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${tx * 0.55}px, ${ty * 0.55}px) scale(${(1 + endScale) / 2.2})`, opacity: 0.95, offset: 0.55 },
    { transform: `translate(${tx}px, ${ty}px) scale(${endScale})`, opacity: 0 },
  ], { duration: 260, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' })
  a.onfinish = a.oncancel = () => ghost.remove()
}

// the drop ring: there the moment the chip is pressed, held until the chip lands, then gone
function ring(dot) {
  const r = document.createElement('div')
  r.className = 'cz-drop-zone cz-drop-zone--tap'
  r.style.left = dot.style.left
  r.style.top = dot.style.top
  dot.parentElement?.appendChild(r)
  const a = r.animate([
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.62 },
    { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0 },
  ], { duration: 400, easing: 'linear' })
  a.onfinish = a.oncancel = () => r.remove()
}
